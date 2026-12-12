<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\Department;
use App\Models\Event;
use App\Models\EventFinanceEntry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class BudgetController extends Controller
{
    /** All departments with their income and expense transactions. */
    public function departments(): JsonResponse
    {
        return response()->json($this->formatDepartments());
    }

    public function storeDepartment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:80', 'unique:departments,name'],
        ]);

        $department = Department::create(['name' => trim($validated['name'])]);

        return response()->json($this->formatDepartment($department->load('transactions')), 201);
    }

    public function storeDepartmentTransaction(Request $request, Department $department): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', 'in:income,expense'],
            'description' => ['required', 'string', 'max:200'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:1000000000'],
        ]);

        $department->transactions()->create($validated);

        return response()->json($this->formatDepartment($department->load('transactions')), 201);
    }

    /** Every event with its ticket revenue (from real bookings), sponsorship, other income and expenses. */
    public function eventFinance(): JsonResponse
    {
        return response()->json($this->formatEvents());
    }

    public function storeEventEntry(Request $request, Event $event): JsonResponse
    {
        $validated = $request->validate([
            'type' => ['required', 'in:expense,sponsor,income'],
            'description' => ['required', 'string', 'max:200'],
            'amount' => ['required', 'numeric', 'min:0.01', 'max:1000000000'],
        ]);

        EventFinanceEntry::create($validated + ['event_id' => $event->id]);

        return response()->json($this->formatEvents(), 201);
    }

    private function formatEvents(): array
    {
        return Event::orderBy('date')->orderBy('id')->get()->map(function (Event $event) {
            $entries = EventFinanceEntry::where('event_id', $event->id)->orderBy('id')->get();

            $ticketRevenue = Booking::where('status', 'confirmed')
                ->whereHas('tickets', fn ($q) => $q->where('event_id', $event->id))
                ->sum('total_amount');

            return [
                'id' => $event->id,
                'name' => $event->title,
                'ticketRevenue' => round((float) $ticketRevenue, 2),
                'sponsorship' => round((float) $entries->where('type', 'sponsor')->sum('amount'), 2),
                'otherIncome' => round((float) $entries->where('type', 'income')->sum('amount'), 2),
                'expenses' => $entries->where('type', 'expense')->map(fn ($e) => [
                    'description' => $e->description,
                    'amount' => (float) $e->amount,
                ])->values(),
            ];
        })->all();
    }

    private function formatDepartments(): array
    {
        return Department::with('transactions')->orderBy('name')->get()
            ->map(fn (Department $d) => $this->formatDepartment($d))->all();
    }

    private function formatDepartment(Department $department): array
    {
        return [
            'id' => $department->id,
            'name' => $department->name,
            'transactions' => $department->transactions->map(fn ($t) => [
                'id' => $t->id,
                'type' => $t->type,
                'description' => $t->description,
                'amount' => (float) $t->amount,
            ])->values(),
        ];
    }
}
