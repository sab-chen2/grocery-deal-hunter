import EmailVerification from '../components/email-verification';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Verify your email | Grocery Deal Hunter', referrer: 'no-referrer', robots: { index: false, follow: false } };

export default function Page() {
  return <main id="main-content" className="auth-page"><section className="auth-heading">
    <p className="eyebrow">ONE SMALL STEP</p><h1>A good shop<br /><em>starts here.</em></h1>
    <p>Confirm your email address to make yourself at home with GroceryHunter.</p>
    <p className="auth-caption">Good groceries. Better everyday choices.</p>
  </section><EmailVerification /></main>;
}
