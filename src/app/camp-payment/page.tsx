import type { Metadata } from 'next';
import Link from 'next/link';
import { AlertCircle, CheckCircle } from 'lucide-react';

export const metadata: Metadata = {
  title: 'Camp Payment | RGA Goaltending',
  robots: { index: false },
};

const MESSAGES: Record<string, { ok: boolean; title: string; text: string }> = {
  success: { ok: true, title: 'Payment Received', text: 'Thank you! Your camp spot is confirmed. We will send a confirmation to your email.' },
  paid: { ok: true, title: 'Already Paid', text: 'This booking is already paid. Your camp spot is confirmed.' },
  canceled: { ok: false, title: 'Payment Not Completed', text: 'You have not been charged. To pay, open the payment link in your email again.' },
  full: { ok: false, title: 'Camp Is Full', text: 'All spots have been taken, and you have not been charged. Please contact us to ask about other options.' },
  invalid: { ok: false, title: 'Link Not Valid', text: 'This payment link does not work. Please check the link in your email or contact us.' },
  error: { ok: false, title: 'Something Went Wrong', text: 'We could not open the payment page. Please try the link in your email again or contact us.' },
};

export default async function CampPaymentPage({
  searchParams,
}: {
  searchParams: Promise<{ result?: string | string[] }>;
}) {
  const { result } = await searchParams;
  const message = (typeof result === 'string' && MESSAGES[result]) || MESSAGES.invalid;

  return (
    <div className="min-h-screen bg-[#050505] text-white flex flex-col items-center justify-center p-6 text-center">
      <div className={`w-20 h-20 rounded-full flex items-center justify-center mb-6 ${message.ok ? 'bg-green-500/20 text-green-500' : 'bg-yellow-500/20 text-yellow-500'}`}>
        {message.ok ? <CheckCircle size={40} /> : <AlertCircle size={40} />}
      </div>
      <h1 className="text-3xl font-black uppercase mb-4">{message.title}</h1>
      <p className="text-gray-400 max-w-md mb-4">{message.text}</p>
      <p className="text-gray-400 max-w-md mb-8">
        Questions? <a href="tel:+14388559083" className="text-white underline">438-855-9083</a> or{' '}
        <a href="mailto:rgagoaltending@gmail.com" className="text-white underline">rgagoaltending@gmail.com</a>
      </p>
      <Link href="/camps" className="bg-white text-black px-8 py-3 rounded font-bold uppercase tracking-widest hover:bg-[#D52B1E] hover:text-white transition-all">Back to Camps</Link>
    </div>
  );
}
