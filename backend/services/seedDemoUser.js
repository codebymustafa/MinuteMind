import bcrypt from 'bcryptjs';
import User from '../models/User.js';

export async function seedDemoUser() {
  const demoEmail = process.env.DEMO_EMAIL?.trim().toLowerCase();
  const demoPassword = process.env.DEMO_PASSWORD;

  if (!demoEmail || !demoPassword) {
    return;
  }

  try {
    const hashedPassword = await bcrypt.hash(demoPassword, 12);
    await User.findOneAndUpdate(
      { email: demoEmail },
      {
        name: 'Judge Demo',
        email: demoEmail,
        password: hashedPassword,
        isDemo: true,
      },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
    );
    console.log('Demo account seeded/verified');
  } catch (error) {
    console.error('Failed to seed demo account:', error.message);
  }
}
