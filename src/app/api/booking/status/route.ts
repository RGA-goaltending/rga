import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { adminAuth, adminDb } from '@/app/lib/firebaseAdmin';
import { getSiteUrl } from '@/app/lib/siteUrl';
import { createPaymentToken, hashPaymentToken } from '@/app/lib/paymentToken';

// Same admin check as the Admin page, but done on the server
async function isAdminRequest(req: NextRequest) {
  const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL;
  const idToken = req.headers.get('authorization')?.replace(/^Bearer /, '');
  if (!adminEmail || !idToken) return false;

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return decoded.email?.toLowerCase() === adminEmail.toLowerCase();
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!(await isAdminRequest(req))) {
      return NextResponse.json({ error: 'Not authorized.' }, { status: 403 });
    }

    const { bookingId, slotId, status } = await req.json();

    if (!bookingId || (status !== 'approved' && status !== 'rejected')) {
      return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
    }

    const bookingRef = adminDb.collection('bookings').doc(bookingId);
    const booking = (await bookingRef.get()).data();

    if (!booking) {
      return NextResponse.json({ error: 'Booking record not found.' }, { status: 404 });
    }

    // --- CAMP REQUESTED WITHOUT AN ACCOUNT: approve + email the payment link ---
    if (booking.type === 'event' && booking.guest && status === 'approved') {
      if (booking.status !== 'pending') {
        return NextResponse.json({ error: 'This request was already processed.' }, { status: 409 });
      }

      const token = createPaymentToken();
      await bookingRef.update({ status: 'approved', paymentTokenHash: hashPaymentToken(token) });

      try {
        const paymentLink = `${getSiteUrl(req)}/api/guest-payment?booking=${bookingId}&token=${token}`;
        const transporter = nodemailer.createTransport({
          service: 'gmail',
          auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS }
        });

        await transporter.sendMail({
          from: '"RGA Goaltending" <no-reply@goalieschool.ca>',
          replyTo: process.env.EMAIL_USER,
          to: booking.clientEmail,
          subject: `Your camp request is approved: ${booking.packageName}`,
          text: [
            `Hi ${booking.clientName},`,
            `Your request for ${booking.packageName} (${booking.trainingDate}) is approved.`,
            `Price: $${booking.price} + 13% HST`,
            `Pay here to secure your spot:\n${paymentLink}`,
            'Your spot is confirmed after payment. Questions? Reply to this email or call 438-855-9083.',
            'Thank you,\nRGA Team'
          ].join('\n\n')
        });
      } catch (emailError) {
        // Without the email the guest cannot pay, so keep the request pending to allow a retry
        await bookingRef.update({ status: 'pending', paymentTokenHash: null });
        throw emailError;
      }

      return NextResponse.json({ success: true });
    }

    // 1. Update Booking Status
    await bookingRef.update({ status });

    // Camps have no training slot to lock or free up
    if (booking.type === 'event') {
      return NextResponse.json({ success: true });
    }

    // 2. Handle Slot Status
    if (status === 'rejected') {
        // Free up the slot
        await adminDb.collection('training_slots').doc(slotId).update({
            status: 'available',
            bookedBy: null,
            bookingId: null
        });
    } else if (status === 'approved') {
        // Keep it locked, maybe mark as approved
        await adminDb.collection('training_slots').doc(slotId).update({
            status: 'approved_pending_payment'
        });
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) { // <--- FIXED: Changed 'any' to 'unknown'
    console.error("Request Error:", error);
    
    let errorMessage = "An unknown error occurred";
    if (error instanceof Error) {
        errorMessage = error.message;
    }
    
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}
