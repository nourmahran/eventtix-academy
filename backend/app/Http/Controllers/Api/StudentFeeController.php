<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Payment;
use App\Models\StudentFee;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class StudentFeeController extends Controller
{
    /**
     * List all student fee records.
     */
    public function index(Request $request): JsonResponse
    {
        $query = StudentFee::with(['invoices.payments']);

        if ($request->filled('search')) {
            $search = $request->string('search')->toString();

            $query->where(function ($q) use ($search) {
                $q->where('student_name', 'like', "%{$search}%")
                    ->orWhere('student_number', 'like', "%{$search}%");
            });
        }

        $students = $query->orderBy('student_name')->get();

        return response()->json($students->map(function ($student) {
            $paid = $student->paid_amount;
            $total = (float) $student->total_fees;

            return [
                'id' => $student->student_number,
                'studentFeeId' => $student->id,
                'name' => $student->student_name,
                'totalFees' => $total,
                'paidAmount' => $paid,
                'remaining' => max(0, $total - $paid),
                'status' => $this->studentStatus($paid, $total),
                'userId' => $student->user_id,
            ];
        }));
    }

    /**
     * Create a student fee record.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_number' => ['required', 'string', 'max:30', 'unique:student_fees,student_number'],
            'student_name' => ['required', 'string', 'max:255'],
            'total_fees' => ['required', 'numeric', 'min:0.01'],
            'opening_paid_amount' => ['nullable', 'numeric', 'min:0'],
        ]);

        if (($validated['opening_paid_amount'] ?? 0) > $validated['total_fees']) {
            throw ValidationException::withMessages([
                'opening_paid_amount' => 'The opening paid amount cannot exceed total fees.',
            ]);
        }

        $student = StudentFee::create($validated);

        return response()->json($student, 201);
    }

    /**
     * View one student fee record with invoices and payments.
     */
    public function show(StudentFee $student): JsonResponse
    {
        $student->load(['invoices.payments']);

        return response()->json([
            'student' => [
                'id' => $student->student_number,
                'studentFeeId' => $student->id,
                'name' => $student->student_name,
                'totalFees' => (float) $student->total_fees,
                'paidAmount' => $student->paid_amount,
                'remaining' => max(0, (float) $student->total_fees - $student->paid_amount),
                'status' => $this->studentStatus(
                    $student->paid_amount,
                    (float) $student->total_fees
                ),
                'userId' => $student->user_id,
            ],
            'invoices' => $student->invoices,
            'payments' => $student->invoices->flatMap(
                fn ($invoice) => $invoice->payments
            )->values(),
        ]);
    }

    /**
     * Create an invoice for a student.
     */
    public function storeInvoice(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_fee_id' => ['required', 'integer', 'exists:student_fees,id'],
            'description' => ['required', 'string', 'max:255'],
            'amount' => ['required', 'numeric', 'min:0.01'],
            'due_date' => ['required', 'date'],
        ]);

        $invoice = Invoice::create([
            ...$validated,
            'invoice_number' => 'INV-' . Str::upper(Str::random(10)),
            'status' => 'Unpaid',
        ]);

        return response()->json($invoice, 201);
    }

    /**
     * Record a payment against an invoice.
     */
    public function storePayment(Request $request, Invoice $invoice): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['required', 'numeric', 'min:0.01'],
            'payment_date' => ['required', 'date'],
            'payment_method' => ['required', 'string', 'max:50'],
        ]);

        $result = DB::transaction(function () use ($invoice, $validated) {
            $lockedInvoice = Invoice::query()
                ->lockForUpdate()
                ->findOrFail($invoice->id);

            $alreadyPaid = (float) $lockedInvoice->payments()->sum('amount');
            $remaining = (float) $lockedInvoice->amount - $alreadyPaid;
            $paymentAmount = (float) $validated['amount'];

            if ($paymentAmount > $remaining + 0.001) {
                throw ValidationException::withMessages([
                    'amount' => 'Payment cannot exceed the remaining invoice balance.',
                ]);
            }

            $payment = $lockedInvoice->payments()->create([
                'payment_number' => 'PAY-' . Str::upper(Str::random(10)),
                ...$validated,
            ]);

            $newPaidAmount = $alreadyPaid + $paymentAmount;

            $lockedInvoice->update([
                'status' => $newPaidAmount >= (float) $lockedInvoice->amount
                    ? 'Paid'
                    : 'Partial',
            ]);

            return [
                'payment' => $payment,
                'invoice' => $lockedInvoice->fresh('payments'),
            ];
        });

        return response()->json($result, 201);
    }

    /**
     * Link a student fee record to a registered student account.
     */
    public function linkAccount(Request $request, StudentFee $student): JsonResponse
    {
        $validated = $request->validate([
            'username' => ['nullable', 'string', 'min:3', 'max:30', 'regex:/^[A-Za-z0-9_]+$/'],
        ]);

        if (empty($validated['username'])) {
            $student->update(['user_id' => null]);

            return response()->json([
                'message' => 'Student account link removed.',
            ]);
        }

        $user = User::query()
            ->where('role', 'student')
            ->where('username', Str::lower($validated['username']))
            ->first();

        if (!$user) {
            throw ValidationException::withMessages([
                'username' => 'No registered student account was found with that username.',
            ]);
        }

        $alreadyLinked = StudentFee::query()
            ->where('user_id', $user->id)
            ->where('id', '!=', $student->id)
            ->exists();

        if ($alreadyLinked) {
            throw ValidationException::withMessages([
                'username' => 'This account is already linked to another student record.',
            ]);
        }

        $student->update(['user_id' => $user->id]);

        return response()->json([
            'message' => 'Student account linked successfully.',
            'userId' => $user->id,
        ]);
    }

    /**
     * Financial dashboard summary.
     */
    public function summary(): JsonResponse
    {
        $students = StudentFee::with('invoices.payments')->get();

        $totalFees = $students->sum(fn ($s) => (float) $s->total_fees);
        $totalPaid = $students->sum(fn ($s) => $s->paid_amount);

        return response()->json([
            'totalStudents' => $students->count(),
            'totalFees' => $totalFees,
            'totalPaid' => $totalPaid,
            'totalRemaining' => max(0, $totalFees - $totalPaid),
            'paidStudents' => $students->filter(
                fn ($s) => $s->paid_amount >= (float) $s->total_fees
            )->count(),
            'partialStudents' => $students->filter(
                fn ($s) => $s->paid_amount > 0
                    && $s->paid_amount < (float) $s->total_fees
            )->count(),
            'unpaidStudents' => $students->filter(
                fn ($s) => $s->paid_amount <= 0
            )->count(),
        ]);
    }

    /**
     * Allow a student to view only their own fee information.
     */
    public function myFees(Request $request): JsonResponse
    {
        abort_unless($request->user()->isStudent(), 403);

        $student = StudentFee::with(['invoices.payments'])
            ->where('user_id', $request->user()->id)
            ->firstOrFail();

        return $this->show($student);
    }

    private function studentStatus(float $paid, float $total): string
    {
        if ($paid >= $total) {
            return 'Paid';
        }

        return $paid > 0 ? 'Partial' : 'Unpaid';
    }
}
