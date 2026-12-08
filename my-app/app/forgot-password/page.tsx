import PasswordRecovery from '../components/password-recovery';
import RecoveryLayout from '../components/recovery-layout';
export const metadata = { title: 'Forgot password | GroceryHunter', referrer: 'no-referrer', robots: { index: false, follow: false } };
export default function Page() { return <RecoveryLayout><PasswordRecovery mode="request" /></RecoveryLayout>; }
