<?php

namespace Database\Seeders;

use App\Models\Event;
use App\Models\TicketTier;
use Illuminate\Database\Seeder;

class EventSeeder extends Seeder
{
    public function run(): void
    {
        $events = [
            [
                'title' => 'Cairo Music Festival',
                'category' => 'Concert',
                'status' => 'published',
                'date' => '2026-12-15',
                'time' => null,
                'location' => 'Cairo, Egypt',
                'price' => 350,
                'image' => 'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?w=800',
                'description' => 'Experience an unforgettable night of live music.',
                'capacity' => 40,
            ],
            [
                'title' => 'Tech Innovation Summit',
                'category' => 'Conference',
                'status' => 'published',
                'date' => '2026-12-20',
                'time' => null,
                'location' => 'New Cairo, Egypt',
                'price' => 200,
                'image' => 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=800',
                'description' => 'Discover the latest technology and innovations.',
                'capacity' => 40,
            ],
            [
                'title' => 'Creative Photography Workshop',
                'category' => 'Workshop',
                'status' => 'published',
                'date' => '2026-12-25',
                'time' => null,
                'location' => 'Giza, Egypt',
                'price' => 150,
                'image' => 'https://images.unsplash.com/photo-1452587925148-ce544e77e70d?w=800',
                'description' => 'Learn photography techniques from professionals.',
                'capacity' => 40,
            ],
            [
                'title' => 'Live Jazz Night',
                'category' => 'Concert',
                'status' => 'published',
                'date' => '2027-01-05',
                'time' => null,
                'location' => 'Zamalek, Cairo',
                'price' => 250,
                'image' => 'https://images.unsplash.com/photo-1516280440614-37939bbacd81?w=800',
                'description' => 'Enjoy an evening of live jazz performances.',
                'capacity' => 40,
            ],
        ];

        foreach ($events as $event) {
            $savedEvent = Event::updateOrCreate(
                ['title' => $event['title']],
                $event
            );

            TicketTier::firstOrCreate(
                [
                    'event_id' => $savedEvent->id,
                    'name' => 'General',
                ],
                [
                    'price' => $savedEvent->price,
                    'total_seats' => $savedEvent->capacity,
                    'available_seats' => $savedEvent->capacity,
                    'student_discount_percent' => 10,
                ]
            );
        }
    }
}
