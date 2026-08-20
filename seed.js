require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Case = require('./models/Case');
const AuditLog = require('./models/AuditLog');

async function run() {
  await connectDB();

  console.log('Clearing existing data...');
  await Promise.all([
    User.deleteMany({}),
    Case.deleteMany({}),
    AuditLog.deleteMany({}),
  ]);

  const hash = (pw) => bcrypt.hash(pw, 10);

  const manager = await User.create({
    name: 'Priya Manager',
    email: process.env.SEED_MANAGER_EMAIL,
    passwordHash: await hash(process.env.SEED_MANAGER_PASSWORD),
    role: 'Manager',
  });

  const agent1 = await User.create({
    name: 'Arjun Agent',
    email: process.env.SEED_AGENT_EMAIL,
    passwordHash: await hash(process.env.SEED_AGENT_PASSWORD),
    role: 'Agent',
  });

  const agent2 = await User.create({
    name: 'Sara Agent',
    email: process.env.SEED_AGENT2_EMAIL,
    passwordHash: await hash(process.env.SEED_AGENT2_PASSWORD),
    role: 'Agent',
  });

  const sampleCase = await Case.create({
    clientName: 'Acme Corp',
    subjectName: 'John Doe',
    caseType: 'Background Check',
    dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    createdBy: manager._id,
    assignedTo: agent1._id,
    status: 'Assigned',
  });

  await AuditLog.create([
    { caseId: sampleCase._id, fromStatus: null, toStatus: 'New', changedBy: manager._id, note: 'Case created' },
    { caseId: sampleCase._id, fromStatus: 'New', toStatus: 'Assigned', changedBy: manager._id, note: 'Assigned at creation' },
  ]);

  console.log('Seed complete:');
  console.log(`  Manager: ${manager.email} / ${process.env.SEED_MANAGER_PASSWORD}`);
  console.log(`  Agent 1: ${agent1.email} / ${process.env.SEED_AGENT_PASSWORD}`);
  console.log(`  Agent 2: ${agent2.email} / ${process.env.SEED_AGENT2_PASSWORD}`);

  await mongoose.disconnect();
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
