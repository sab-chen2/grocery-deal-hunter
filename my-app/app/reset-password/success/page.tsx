import Link from 'next/link';
import RecoveryLayout from '../../components/recovery-layout';
export const metadata = { title: 'Password changed | GroceryHunter', referrer: 'no-referrer', robots: { index: false, follow: false } };
export default function Page() { return <RecoveryLayout><section className="auth-card verification-card">
  <h2>Password changed</h2><p className="auth-intro">Sign in with your new password. If your email still needs verification, we will help you finish that next.</p>
  <Link className="verification-sign-in" href="/login">Continue to sign in</Link>
</section></RecoveryLayout>; }
