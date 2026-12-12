<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\BudgetController;
use App\Http\Controllers\Api\EventController;
use App\Http\Controllers\Api\CheckoutDraftController;
use App\Http\Controllers\Api\StudentFeeController;
use App\Http\Controllers\Api\PayrollController;
use Illuminate\Support\Facades\Route;

// Authentication
Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:eventtix-register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:eventtix-login');

// Public Events
Route::get('/events', [EventController::class, 'index']);
Route::get('/events/{event}', [EventController::class, 'show']);

Route::middleware('auth:sanctum')->group(function () {

    // User Management
    Route::get('/user', [AuthController::class, 'show']);
    Route::patch('/user', [AuthController::class, 'update']);
    Route::delete('/user', [AuthController::class, 'destroy'])->middleware('throttle:5,1');
    Route::post('/user/event-updates-subscription', [AuthController::class, 'subscribe'])->middleware('throttle:5,1');

    Route::get('/students/by-username/{username}', [AuthController::class, 'lookupStudent'])
        ->where('username', '[A-Za-z0-9_]{3,30}')
        ->middleware('throttle:30,1');

    Route::post('/logout', [AuthController::class, 'logout']);

    // Bookings
    Route::post('/bookings', [BookingController::class, 'store']);
    Route::get('/bookings', [BookingController::class, 'index']);
    Route::get('/bookings/{booking}', [BookingController::class, 'show']);
    Route::delete('/bookings/{booking}', [BookingController::class, 'cancel']);

    // Event Management
    Route::middleware('can:manage-events')->group(function () {
        Route::post('/events', [EventController::class, 'store']);
        Route::put('/events/{event}', [EventController::class, 'update']);
        Route::delete('/events/{event}', [EventController::class, 'destroy']);
    });

    // Student Fees
    Route::get('/my-fees', [StudentFeeController::class, 'myFees']);

    // Finance Management
    Route::middleware('can:manage-finance')->prefix('finance')->group(function () {

        // Student Fees
        Route::get('/summary', [StudentFeeController::class, 'summary']);
        Route::get('/students', [StudentFeeController::class, 'index']);
        Route::post('/students', [StudentFeeController::class, 'store']);
        Route::get('/students/{student}', [StudentFeeController::class, 'show']);
        Route::post('/students/{student}/link-account', [StudentFeeController::class, 'linkAccount']);
        Route::post('/invoices', [StudentFeeController::class, 'storeInvoice']);
        Route::post('/invoices/{invoice}/payments', [StudentFeeController::class, 'storePayment']);

        // Staff Payroll
        Route::get('/payroll', [PayrollController::class, 'index']);
        Route::post('/payroll/employees', [PayrollController::class, 'storeEmployee']);
        Route::put('/payroll/employees/{employee}', [PayrollController::class, 'updateEmployee']);
        Route::post('/payroll/employees/{employee}/event-allowances', [
            PayrollController::class,
            'storeEventAllowance'
        ]);

        // Department budgets and event finance
        Route::get('/departments', [BudgetController::class, 'departments']);
        Route::post('/departments', [BudgetController::class, 'storeDepartment']);
        Route::post('/departments/{department}/transactions', [BudgetController::class, 'storeDepartmentTransaction']);
        Route::get('/event-finance', [BudgetController::class, 'eventFinance']);
        Route::post('/event-finance/{event}/entries', [BudgetController::class, 'storeEventEntry']);

        // Payroll Generation and History
        Route::post('/payroll/runs', [PayrollController::class, 'generate']);
        Route::get('/payroll/runs', [PayrollController::class, 'runs']);
        Route::get('/payroll/runs/{payrollRun}', [PayrollController::class, 'showRun']);

        // Salary Payments
        Route::post('/payroll/items/{payrollItem}/payments', [
            PayrollController::class,
            'storeSalaryPayment'
        ]);
    });
});

// Checkout Draft
Route::middleware(['auth:sanctum', 'throttle:60,1'])
    ->prefix('checkout-draft')
    ->controller(CheckoutDraftController::class)
    ->group(function () {
        Route::get('/', 'show');
        Route::post('/', 'store');
        Route::patch('/', 'update');
        Route::delete('/', 'destroy');
    });
