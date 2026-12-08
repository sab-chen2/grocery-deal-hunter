import PasswordRecovery from '../components/password-recovery';
import RecoveryLayout from '../components/recovery-layout';
export const dynamic = 'force-dynamic';
export const metadata = { title: 'Reset password | GroceryHunter', referrer: 'no-referrer', robots: { index: false, follow: false } };
export default function Page() { return <RecoveryLayout><PasswordRecovery mode="reset" /></RecoveryLayout>; }
