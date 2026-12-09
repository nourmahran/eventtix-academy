<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Employee;
use App\Models\PayrollRun;
use App\Models\PayrollItem;
use App\Models\SalaryPayment;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PayrollController extends Controller
{
    /**
     * List employees and their event allowances.
     */
    public function index(): JsonResponse
    {
        $employees = Employee::with('eventAllowances')
            ->orderBy('name')
            ->get();

        return response()->json([
            'staff' => $employees->map(
                fn (Employee $employee) => $this->formatEmployee($employee)
            ),
        ]);
    }

    /**
     * Create a new employee.
     */
    public function storeEmployee(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'position' => ['required', 'string', 'max:255'],
            'basicSalary' => ['required', 'numeric', 'min:0'],
            'allowances' => ['nullable', 'numeric', 'min:0'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
        ]);

        $allowances = (float) ($validated['allowances'] ?? 0);
        $deductions = (float) ($validated['deductions'] ?? 0);
        $salary = (float) $validated['basicSalary'];

        $this->validateDeductions($deductions, $salary + $allowances);

        $employee = Employee::create([
            'employee_number' => 'ST-' . Str::upper(Str::random(10)),
            'name' => trim($validated['name']),
            'position' => trim($validated['position']),
            'basic_salary' => $salary,
            'allowances' => $allowances,
            'deductions' => $deductions,
        ]);

        return response()->json([
            'message' => 'Employee created successfully.',
            'staff' => $this->formatEmployee($employee),
        ], 201);
    }

    /**
     * Update employee details and salary.
     */
    public function updateEmployee(Request $request, Employee $employee): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'position' => ['required', 'string', 'max:255'],
            'basicSalary' => ['required', 'numeric', 'min:0'],
            'allowances' => ['nullable', 'numeric', 'min:0'],
            'deductions' => ['nullable', 'numeric', 'min:0'],
        ]);

        $allowances = (float) ($validated['allowances'] ?? 0);
        $deductions = (float) ($validated['deductions'] ?? 0);
        $salary = (float) $validated['basicSalary'];

        $this->validateDeductions($deductions, $salary + $allowances);

        $employee->update([
            'name' => trim($validated['name']),
            'position' => trim($validated['position']),
            'basic_salary' => $salary,
            'allowances' => $allowances,
            'deductions' => $deductions,
        ]);

        return response()->json([
            'message' => 'Employee updated successfully.',
            'staff' => $this->formatEmployee(
                $employee->fresh('eventAllowances')
            ),
        ]);
    }

    /**
     * Add an event allowance to an employee.
     */
    public function storeEventAllowance(
        Request $request,
        Employee $employee
    ): JsonResponse {
        $validated = $request->validate([
            'eventName' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'month' => ['required', 'date_format:Y-m'],
        ]);

        $allowance = $employee->eventAllowances()->create([
            'event_name' => trim($validated['eventName']),
            'amount' => $validated['amount'],
            'month' => $validated['month'],
        ]);

        return response()->json([
            'message' => 'Event allowance added successfully.',
            'allowance' => [
                'id' => $allowance->id,
                'eventName' => $allowance->event_name,
                'amount' => (float) $allowance->amount,
                'month' => $allowance->month,
            ],
        ], 201);
    }

    /**
     * Generate and save an immutable monthly payroll snapshot.
     */
    public function generate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'month' => ['required', 'date_format:Y-m'],
        ]);

        $month = $validated['month'];

        $run = DB::transaction(function () use ($month) {
            if (PayrollRun::where('month', $month)->exists()) {
                throw ValidationException::withMessages([
                    'month' => 'Payroll has already been generated for this month.',
                ]);
            }

            $employees = Employee::query()
                ->where('is_active', true)
                ->with('eventAllowances')
                ->orderBy('name')
                ->get();

            if ($employees->isEmpty()) {
                throw ValidationException::withMessages([
                    'month' => 'There are no active employees to include in payroll.',
                ]);
            }

            $run = PayrollRun::create([
                'month' => $month,
                'total_employees' => $employees->count(),
                'status' => 'Generated',
                'generated_at' => now(),
            ]);

            $totalBasic = 0;
            $totalAllowances = 0;
            $totalDeductions = 0;
            $totalNet = 0;

            foreach ($employees as $employee) {
                $basic = (float) $employee->basic_salary;
                $regular = (float) $employee->allowances;
                $deductions = (float) $employee->deductions;

                $event = (float) $employee->eventAllowances
                    ->where('month', $month)
                    ->sum('amount');

                $net = round(
                    $basic + $regular + $event - $deductions,
                    2
                );

                if ($net < 0) {
                    throw ValidationException::withMessages([
                        'month' => "Invalid negative salary for {$employee->name}.",
                    ]);
                }

                $run->items()->create([
                    'employee_id' => $employee->id,
                    'employee_number' => $employee->employee_number,
                    'employee_name' => $employee->name,
                    'position' => $employee->position,
                    'basic_salary' => $basic,
                    'regular_allowances' => $regular,
                    'event_allowances' => $event,
                    'deductions' => $deductions,
                    'net_salary' => $net,
                    'payment_status' => $net == 0 ? 'Paid' : 'Pending',
                ]);

                $totalBasic += $basic;
                $totalAllowances += $regular + $event;
                $totalDeductions += $deductions;
                $totalNet += $net;
            }

            $run->update([
                'total_basic_salary' => $totalBasic,
                'total_allowances' => $totalAllowances,
                'total_deductions' => $totalDeductions,
                'total_net_salary' => $totalNet,
                'status' => $totalNet == 0 ? 'Paid' : 'Generated',
            ]);

            return $run->load('items');
        });

        return response()->json([
            'message' => 'Monthly payroll generated successfully.',
            'payroll' => $this->formatRun($run),
        ], 201);
    }

    /**
     * List historical payroll runs.
     */
    public function runs(): JsonResponse
    {
        $runs = PayrollRun::withCount('items')
            ->orderByDesc('month')
            ->get();

        return response()->json([
            'runs' => $runs,
        ]);
    }

    /**
     * View a payroll run with employee snapshots and payments.
     */
    public function showRun(PayrollRun $payrollRun): JsonResponse
    {
        $payrollRun->load('items.payments');

        return response()->json([
            'payroll' => $this->formatRun($payrollRun),
        ]);
    }

    /**
     * Record a full or partial salary payment.
     */
    public function storeSalaryPayment(
        Request $request,
        PayrollItem $payrollItem
    ): JsonResponse {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'paid_at' => ['required', 'date'],
            'payment_method' => [
                'required',
                'string',
                'max:50',
            ],
            'reference_number' => [
                'nullable',
                'string',
                'max:255',
            ],
            'notes' => ['nullable', 'string', 'max:1000'],
        ]);

        $result = DB::transaction(function () use (
            $payrollItem,
            $validated
        ) {
            $item = PayrollItem::query()
                ->lockForUpdate()
                ->findOrFail($payrollItem->id);

            $alreadyPaid = (float) $item->payments()->sum('amount');
            $netSalary = (float) $item->net_salary;
            $remaining = round($netSalary - $alreadyPaid, 2);
            $amount = round((float) $validated['amount'], 2);

            if ($remaining <= 0) {
                throw ValidationException::withMessages([
                    'amount' => 'This salary has already been fully paid.',
                ]);
            }

            if ($amount > $remaining) {
                throw ValidationException::withMessages([
                    'amount' => 'Payment exceeds the remaining salary balance.',
                ]);
            }

            $payment = $item->payments()->create([
                ...$validated,
                'amount' => $amount,
            ]);

            $newPaid = round($alreadyPaid + $amount, 2);

            $item->update([
                'payment_status' => $newPaid >= $netSalary
                    ? 'Paid'
                    : 'Partial',
            ]);

            $run = PayrollRun::query()
                ->lockForUpdate()
                ->findOrFail($item->payroll_run_id);

            $statuses = $run->items()->pluck('payment_status');

            $run->update([
                'status' => $statuses->every(
                    fn ($status) => $status === 'Paid'
                ) ? 'Paid' : (
                    $statuses->contains('Paid') ||
                    $statuses->contains('Partial')
                        ? 'Partially Paid'
                        : 'Generated'
                ),
            ]);

            return [
                'payment' => $payment,
                'payrollItem' => $item->fresh('payments'),
            ];
        });

        return response()->json([
            'message' => 'Salary payment recorded successfully.',
            'payment' => $result['payment'],
            'payrollItem' => $result['payrollItem'],
        ], 201);
    }

    /**
     * Format employee data for Angular.
     */
    private function formatEmployee(Employee $employee): array
    {
        return [
            'id' => $employee->employee_number,
            'databaseId' => $employee->id,
            'name' => $employee->name,
            'position' => $employee->position,
            'basicSalary' => (float) $employee->basic_salary,
            'allowances' => (float) $employee->allowances,
            'deductions' => (float) $employee->deductions,
            'eventAllowances' => $employee->eventAllowances->map(
                fn ($allowance) => [
                    'id' => $allowance->id,
                    'eventName' => $allowance->event_name,
                    'amount' => (float) $allowance->amount,
                    'month' => $allowance->month,
                ]
            )->values(),
        ];
    }

    /**
     * Format a payroll run for API responses.
     */
    private function formatRun(PayrollRun $run): array
    {
        return [
            'id' => $run->id,
            'month' => $run->month,
            'totalEmployees' => $run->total_employees,
            'totalBasicSalary' => (float) $run->total_basic_salary,
            'totalAllowances' => (float) $run->total_allowances,
            'totalDeductions' => (float) $run->total_deductions,
            'totalNetSalary' => (float) $run->total_net_salary,
            'status' => $run->status,
            'generatedAt' => $run->generated_at,
            'items' => $run->items->map(function ($item) {
                $paid = (float) $item->payments->sum('amount');

                return [
                    'id' => $item->id,
                    'employeeId' => $item->employee_id,
                    'employeeNumber' => $item->employee_number,
                    'employeeName' => $item->employee_name,
                    'position' => $item->position,
                    'basicSalary' => (float) $item->basic_salary,
                    'regularAllowances' => (float) $item->regular_allowances,
                    'eventAllowances' => (float) $item->event_allowances,
                    'deductions' => (float) $item->deductions,
                    'netSalary' => (float) $item->net_salary,
                    'paidAmount' => $paid,
                    'remainingAmount' => max(
                        0,
                        round((float) $item->net_salary - $paid, 2)
                    ),
                    'paymentStatus' => $item->payment_status,
                    'payments' => $item->payments,
                ];
            })->values(),
        ];
    }

    /**
     * Prevent deductions from exceeding regular earnings.
     */
    private function validateDeductions(
        float $deductions,
        float $earnings
    ): void {
        if ($deductions > $earnings) {
            throw ValidationException::withMessages([
                'deductions' => 'Deductions cannot exceed basic salary plus regular allowances.',
            ]);
        }
    }
}
