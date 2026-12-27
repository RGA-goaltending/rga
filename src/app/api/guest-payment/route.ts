import { NextRequest, NextResponse } from 'next/server';
import Stripe from 'stripe';
import { adminDb } from '@/app/lib/firebaseAdmin';
import { getSiteUrl } from '@/app/lib/siteUrl';
import { isValidPaymentToken } from '@/app/lib/paymentToken';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-11-17.clover',
});

// Opened from the payment link in the approval email (camp guests without an account).
// Leads to the same Stripe Checkout page as "Pay Now" in My Bookings.
export async function GET(req: NextRequest) {
  const siteUrl = getSiteUrl(req);
  const showResult = (result: string) =>
    NextResponse.redirect(`${siteUrl}/camp-payment?result=${result}`, 303);

  try {
    const bookingId = req.nextUrl.searchParams.get('booking') || '';
    const token = req.nextUrl.searchParams.get('token') || '';

    if (!bookingId || bookingId.includes('/') || !token) return showResult('invalid');

    const bookingSnap = await adminDb.collection('bookings').doc(bookingId).get();
    const booking = bookingSnap.data();

    if (!booking || !booking.guest || !isValidPaymentToken(token, booking.paymentTokenHash)) {
      return showResult('invalid');
    }
    if (booking.status === 'paid') return showResult('paid');
    if (booking.status !== 'approved') return showResult('invalid');

    const eventSnap = await adminDb.collection('events').doc(booking.slotId).get();
    const event = eventSnap.data();
    if (!event || (event.bookedCount || 0) >= event.capacity) return showResult('full');

    // Price comes from the booking record. HST is 13%, same as in checkout_sessions.
    const unitAmountCents = Math.round(Number(booking.price) * 1.13 * 100);

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'cad',
            product_data: {
              name: `RGA: ${booking.packageName}`,
              description: `Booking ID: ${bookingId}`,
            },
            unit_amount: unitAmountCents,
          },
          quantity: 1,
        },
      ],
      mode: 'payment',
      success_url: `${siteUrl}/camp-payment?result=success`,
      cancel_url: `${siteUrl}/camp-payment?result=canceled`,
      metadata: {
        bookingId,
        slotId: booking.slotId,
        userId: 'guest', // The webhook needs a value here to count the camp spot
        type: 'event',
      },
      customer_email: booking.clientEmail,
    });

    if (!session.url) return showResult('error');
    return NextResponse.redirect(session.url, 303);
  } catch (error: unknown) {
    console.error('Guest Payment Error:', error);
    return showResult('error');
  }
}
