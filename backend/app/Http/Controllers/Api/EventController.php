<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Event;
use App\Models\Ticket;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class EventController extends Controller
{
    public function index(Request $request)
    {
        $query = Event::where('status', 'published')
            ->with('ticketTiers');

        if ($request->filled('search')) {
            $search = $request->input('search');

            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                    ->orWhere('location', 'like', "%{$search}%");
            });
        }

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        return response()->json(
            $query->orderBy('date')->orderBy('time')->get()
        );
    }

   public function show(Event $event)
{
    abort_unless($event->status === 'published', 404);

    $event->load('ticketTiers');

    $event->setAttribute(
        'booked_seats',
        Ticket::where('event_id', $event->id)
            ->where('status', 'confirmed')
            ->pluck('seat_number')
    );

    return response()->json($event);
}

    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'category' => 'required|string|max:100',
            'status' => 'sometimes|in:draft,published,cancelled,completed',
            'date' => 'required|date',
            'time' => 'nullable|date_format:H:i',
            'location' => 'required|string|max:255',
            'price' => 'required|numeric|min:0',
            'image' => 'nullable|string|max:2048',
            'description' => 'required|string',
            'capacity' => 'required|integer|min:1|max:40',
        ]);

        // Every event needs a ticket tier, otherwise students cannot book it.
        $event = DB::transaction(function () use ($validated) {
            $event = Event::create($validated);

            $event->ticketTiers()->create([
                'name' => 'General',
                'price' => $event->price,
                'total_seats' => $event->capacity,
                'available_seats' => $event->capacity,
                'student_discount_percent' => 10,
            ]);

            return $event;
        });

        return response()->json($event->load('ticketTiers'), 201);
    }

    public function update(Request $request, Event $event)
    {
        $validated = $request->validate([
            'title' => 'sometimes|required|string|max:255',
            'category' => 'sometimes|required|string|max:100',
            'status' => 'sometimes|in:draft,published,cancelled,completed',
            'date' => 'sometimes|required|date',
            'time' => 'nullable|date_format:H:i',
            'location' => 'sometimes|required|string|max:255',
            'price' => 'sometimes|required|numeric|min:0',
            'image' => 'nullable|string|max:2048',
            'description' => 'sometimes|required|string',
            'capacity' => 'sometimes|required|integer|min:1|max:40',
        ]);

        if (isset($validated['capacity'])) {
            $issuedTickets = Ticket::where('event_id', $event->id)->count();

            if ($validated['capacity'] < $issuedTickets) {
                return response()->json([
                    'message' => 'Event capacity cannot be lower than the number of tickets already issued.',
                ], 422);
            }
        }

        DB::transaction(function () use ($event, $validated) {
            $event->update($validated);

            // Keep the default ticket tier in step with the event's price and capacity.
            $tier = $event->ticketTiers()->orderBy('id')->first();

            if ($tier && (isset($validated['price']) || isset($validated['capacity']))) {
                $sold = Ticket::where('event_id', $event->id)
                    ->where('status', 'confirmed')
                    ->count();

                $tier->update([
                    'price' => $event->price,
                    'total_seats' => $event->capacity,
                    'available_seats' => max(0, $event->capacity - $sold),
                ]);
            }
        });

        return response()->json($event->load('ticketTiers'));
    }

    public function destroy(Event $event)
    {
        $hasTickets = Ticket::where('event_id', $event->id)->exists();

        if ($hasTickets) {
            return response()->json([
                'message' => 'This event cannot be deleted because tickets have been issued.',
            ], 409);
        }

        $event->delete();

        return response()->json([
            'message' => 'Event deleted successfully.',
        ]);
    }
}
