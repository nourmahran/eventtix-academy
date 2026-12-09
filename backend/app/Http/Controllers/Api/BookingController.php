<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreBookingRequest;
use App\Models\Booking;
use App\Models\Event;
use App\Models\Ticket;
use App\Models\TicketTier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class BookingController extends Controller
{
    public function show(Request $request, Booking $booking)
    {
        if ($booking->user_id !== $request->user()->id) {
            abort(403, 'You are not allowed to view this booking.');
        }

        $booking->load('tickets.event', 'tickets.ticketTier');

        return response()->json([
            'booking' => $booking,
        ]);
    }

    public function index(Request $request)
    {
        $bookings = Booking::where('user_id', $request->user()->id)
            ->with('tickets.event', 'tickets.ticketTier')
            ->latest()
            ->get();

        return response()->json([
            'bookings' => $bookings,
        ]);
    }

    public function store(StoreBookingRequest $request)
    {
        $data = $request->validated();

        $booking = DB::transaction(function () use ($request, $data) {
            $event = Event::whereKey($data['event_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($event->status !== 'published') {
                throw ValidationException::withMessages([
                    'event_id' => 'This event is not available for booking.',
                ]);
            }

            if (now()->toDateString() > $event->date->toDateString()) {
                throw ValidationException::withMessages([
                    'event_id' => 'This event has already passed.',
                ]);
            }

            $tier = TicketTier::whereKey($data['ticket_tier_id'])
                ->where('event_id', $event->id)
                ->lockForUpdate()
                ->firstOrFail();

            $seats = $data['selected_seats'];
            $seatCount = count($seats);

            foreach ($seats as $seat) {
                $seatNumber = (ord($seat[0]) - ord('A')) * 8
                    + (int) substr($seat, 1);

                if ($seatNumber > $event->capacity) {
                    throw ValidationException::withMessages([
                        'selected_seats' => "Seat {$seat} exceeds event capacity.",
                    ]);
                }
            }

            $alreadyBooked = Ticket::where('event_id', $event->id)
                ->whereIn('seat_number', $seats)
                ->exists();

            if ($alreadyBooked) {
                throw ValidationException::withMessages([
                    'selected_seats' => 'One or more selected seats are already booked.',
                ]);
            }

            if ($tier->available_seats < $seatCount) {
                throw ValidationException::withMessages([
                    'selected_seats' => 'Not enough seats are available.',
                ]);
            }

            $unitPrice = (int) round((float) $tier->price * 100);
            $subtotal = $unitPrice * $seatCount;

            $discountPercent = $request->user()->isStudent()
                ? $tier->student_discount_percent
                : 0;

            $discount = (int) round($subtotal * $discountPercent / 100);
            $total = $subtotal - $discount;

            $savedBooking = Booking::create([
                'user_id' => $request->user()->id,
                'booking_reference' => 'BK-'.Str::uuid(),
                'subtotal' => $subtotal / 100,
                'discount_amount' => $discount / 100,
                'total_amount' => $total / 100,
                'status' => 'confirmed',
            ]);

            foreach ($seats as $seat) {
                $ticketReference = 'ET-'.Str::uuid();

                $qrCode = QrCode::format('svg')
                    ->size(200)
                    ->generate($ticketReference);

                $savedBooking->tickets()->create([
                    'event_id' => $event->id,
                    'ticket_tier_id' => $tier->id,
                    'seat_number' => $seat,
                    'ticket_reference' => $ticketReference,
                    'qr_code_data' => $qrCode,
                    'status' => 'confirmed',
                ]);
            }

            $tier->decrement('available_seats', $seatCount);

            return $savedBooking->load('tickets');
        }, 3);

        return response()->json([
            'message' => 'Booking created successfully.',
            'booking' => $booking,
        ], 201);
    }

    public function cancel(Request $request, Booking $booking)
    {
        if ($booking->user_id !== $request->user()->id) {
            abort(403, 'You are not allowed to cancel this booking.');
        }

        DB::transaction(function () use ($booking) {
            $booking = Booking::whereKey($booking->id)
                ->lockForUpdate()
                ->firstOrFail();

            if ($booking->status === 'cancelled') {
                throw ValidationException::withMessages([
                    'booking' => 'This booking has already been cancelled.',
                ]);
            }

            $tickets = $booking->tickets()->get();

            foreach ($tickets as $ticket) {
                $tier = TicketTier::whereKey($ticket->ticket_tier_id)
                    ->lockForUpdate()
                    ->firstOrFail();

                $tier->increment('available_seats');
            }

            $booking->update(['status' => 'cancelled']);

            $booking->tickets()->update(['status' => 'cancelled']);
        }, 3);

        return response()->json([
            'message' => 'Booking cancelled successfully.',
        ]);
    }
}
