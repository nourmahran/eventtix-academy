<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreBookingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'event_id' => 'required|integer|exists:events,id',

            'ticket_tier_id' => 'required|integer|exists:ticket_tiers,id',

            'selected_seats' => 'required|array|min:1|max:40',

            'selected_seats.*' => [
                'required',
                'string',
                'distinct',
                'regex:/^[A-E][1-8]$/',
            ],
        ];
    }
}
