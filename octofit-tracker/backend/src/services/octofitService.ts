import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function isRecord(input: unknown): input is Record<string, unknown> {
  return typeof input === 'object' && input !== null && !Array.isArray(input);
}

function isObjectIdArray(input: unknown): input is string[] {
  return Array.isArray(input) && input.every(
    (value: unknown) => typeof value === 'string' && mongoose.isObjectIdOrHexString(value),
  );
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!isRecord(input)) {
    throw Object.assign(new Error('Activity input must be an object'), { status: 400 });
  }

  const { userId, teamId, type, minutes } = input;
  if (
    typeof userId !== 'string' ||
    !mongoose.isObjectIdOrHexString(userId) ||
    typeof teamId !== 'string' ||
    !mongoose.isObjectIdOrHexString(teamId) ||
    typeof type !== 'string' ||
    !type.trim() ||
    typeof minutes !== 'number' ||
    !Number.isFinite(minutes) ||
    minutes <= 0
  ) {
    throw Object.assign(new Error('Activity input is invalid'), { status: 400 });
  }

  const [user, teamExists] = await Promise.all([
    User.findById(userId).select('team').lean(),
    Team.exists({ _id: teamId }),
  ]);
  if (!user || !teamExists) {
    throw Object.assign(new Error('Activity user or team was not found'), { status: 404 });
  }
  if (user.team?.toString() !== new mongoose.Types.ObjectId(teamId).toString()) {
    throw Object.assign(new Error('Activity team does not match the user team'), { status: 409 });
  }

  return Activity.create({
    user: userId,
    team: teamId,
    type,
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
}

export async function listTeams() {
  const teams = await Team.find().lean();
  const memberIds = teams.flatMap((team) => team.members);
  const users = memberIds.length
    ? await User.find({ _id: { $in: memberIds } }).select('_id name').lean()
    : [];

  const namesById = new Map(
    users.map((user) => [user._id.toString(), user.name]),
  );

  return teams.map((team) => ({
    ...team,
    memberNames: team.members.map((memberId) => {
      const name = namesById.get(memberId.toString());
      if (name === undefined) {
        throw new Error(`Team member ${memberId.toString()} was not found`);
      }
      return name;
    }),
  }));
}

export async function createTeam(input: unknown) {
  if (!isRecord(input)) {
    throw Object.assign(new Error('Team input must be an object'), { status: 400 });
  }

  const { name, mascot, members } = input;
  if (typeof name !== 'string' || !name.trim()) {
    throw Object.assign(new Error('Team name is required'), { status: 400 });
  }
  if (typeof mascot !== 'string' || !mascot.trim()) {
    throw Object.assign(new Error('Team mascot is required'), { status: 400 });
  }

  let memberIds: string[] | undefined;
  if (members !== undefined) {
    if (!isObjectIdArray(members)) {
      throw Object.assign(new Error('Team members must be ObjectId strings'), { status: 400 });
    }
    if (new Set(members.map((memberId) => memberId.toLowerCase())).size !== members.length) {
      throw Object.assign(new Error('Team members must not contain duplicate IDs'), { status: 400 });
    }
    memberIds = members;
  }

  if (memberIds?.length) {
    const foundMembers = await User.find({ _id: { $in: memberIds } }).select('_id').lean();
    if (foundMembers.length !== new Set(memberIds).size) {
      throw Object.assign(new Error('One or more team members were not found'), { status: 404 });
    }
  }

  const team = await Team.create({ name, mascot, members: memberIds });
  if (memberIds?.length) {
    await Team.updateMany(
      { _id: { $ne: team._id }, members: { $in: memberIds } },
      { $pull: { members: { $in: memberIds } } },
    );
    await User.updateMany({ _id: { $in: memberIds } }, { $set: { team: team._id } });
  }
  return team;
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
    {
      $lookup: {
        from: Team.collection.name,
        localField: '_id',
        foreignField: '_id',
        as: 'team',
      },
    },
    { $unwind: '$team' },
    { $sort: { totalPoints: -1 } },
  ]);

  return totals.map((entry: { team: { name: string }; totalPoints: number }, index: number) => ({
    teamName: entry.team.name,
    totalPoints: entry.totalPoints,
    rank: index + 1,
  }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) {
    throw Object.assign(new Error('User was not found'), { status: 404 });
  }

  const recentActivity = await Activity.findOne({ user: user._id })
    .sort({ occurredAt: -1 })
    .lean();

  const activityFocus = recentActivity?.type === 'strength'
    ? 'strength'
    : recentActivity?.type === 'run' || recentActivity?.type === 'cycle'
      ? 'endurance'
      : undefined;
  const focus = activityFocus ?? user.fitnessGoal;

  const workouts = await Workout.find({ focus }).limit(1).lean();
  return workouts.map((workout) => ({
    ...workout,
    reason: activityFocus
      ? `Matches your recent ${recentActivity?.type} activity`
      : `Matches your ${user.fitnessGoal} fitness goal`,
  }));
}

export { User };
