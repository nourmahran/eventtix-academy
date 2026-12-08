
<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CheckoutDraftController;
use App\Http\Controllers\Api\StudentFeeController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register'])
    ->middleware('throttle:eventtix-register');

Route::post('/login', [AuthController::class, 'login'])
    ->middleware('throttle:eventtix-login');

Route::middleware('auth:sanctum')->group(function () {

    // Authentication and user management
    Route::get('/user', [AuthController::class, 'show']);
    Route::patch('/user', [AuthController::class, 'update']);

    Route::delete('/user', [AuthController::class, 'destroy'])
        ->middleware('throttle:5,1');

    Route::post('/user/event-updates-subscription', [AuthController::class, 'subscribe'])
        ->middleware('throttle:5,1');

    Route::get('/students/by-username/{username}', [AuthController::class, 'lookupStudent'])
        ->where('username', '[A-Za-z0-9_]{3,30}')
        ->middleware('throttle:30,1');

    Route::post('/logout', [AuthController::class, 'logout']);

    // Student Fees: students can access only their own records.
    Route::get('/my-fees', [StudentFeeController::class, 'myFees']);

    // Finance management: Admin and Accounting only.
    Route::middleware('can:manage-finance')
        ->prefix('finance')
        ->group(function () {

            Route::get('/summary', [StudentFeeController::class, 'summary']);

            Route::get('/students', [StudentFeeController::class, 'index']);
            Route::post('/students', [StudentFeeController::class, 'store']);
            Route::get('/students/{student}', [StudentFeeController::class, 'show']);

            Route::post('/students/{student}/link-account', [
                StudentFeeController::class,
                'linkAccount'
            ]);

            Route::post('/invoices', [
                StudentFeeController::class,
                'storeInvoice'
            ]);

            Route::post('/invoices/{invoice}/payments', [
                StudentFeeController::class,
                'storePayment'
            ]);
        });
});

// Checkout draft
Route::middleware(['auth:sanctum', 'throttle:60,1'])
    ->prefix('checkout-draft')
    ->controller(CheckoutDraftController::class)
    ->group(function () {
        Route::get('/', 'show');
        Route::post('/', 'store');
        Route::patch('/', 'update');
        Route::delete('/', 'destroy');
    });
