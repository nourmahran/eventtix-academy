<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BookingController;
use App\Http\Controllers\Api\EventController;
use Illuminate\Support\Facades\Route;

Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:eventtix-register');
Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:eventtix-login');
Route::get('/events', [EventController::class, 'index']);
Route::get('/events/{event}', [EventController::class, 'show']);

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', [AuthController::class, 'show']);
    Route::patch('/user', [AuthController::class, 'update']);
    Route::delete('/user', [AuthController::class, 'destroy'])->middleware('throttle:5,1');
    Route::post('/user/event-updates-subscription', [AuthController::class, 'subscribe'])->middleware('throttle:5,1');
    Route::get('/students/by-username/{username}', [AuthController::class, 'lookupStudent'])
        ->where('username', '[A-Za-z0-9_]{3,30}')
        ->middleware('throttle:30,1');
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::post('/bookings', [BookingController::class, 'store']);
    Route::get('/bookings', [BookingController::class, 'index']);
    Route::get('/bookings/{booking}', [BookingController::class, 'show']);
    Route::delete('/bookings/{booking}', [BookingController::class, 'cancel']);

    Route::middleware('can:manage-events')->group(function () {
        Route::post('/events', [EventController::class, 'store']);
        Route::put('/events/{event}', [EventController::class, 'update']);
        Route::delete('/events/{event}', [EventController::class, 'destroy']);
    });
});
