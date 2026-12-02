<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEvent;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    public function register(Request $request)
    {
        $data = $request->validate(['name' => ['required', 'string', 'min:2', 'max:80'], 'email' => ['required', 'email', 'max:160', 'unique:users,email'], 'password' => ['required', 'string', 'min:8', 'max:72']]);
        $user = User::create([...$data, 'email' => Str::lower($data['email']), 'role' => 'user']);
        $token = $user->createToken('mobile')->plainTextToken;
        $this->audit('auth.register', 'New standard user registered', $request, $user);
        return response()->json(['user' => $user, 'csrf' => null, 'token' => $token], 201);
    }

    public function login(Request $request)
    {
        $data = $request->validate(['email' => ['required', 'email'], 'password' => ['required', 'string']]);
        $key = Str::lower($data['email']).'|'.$request->ip();
        if (RateLimiter::tooManyAttempts($key, 5)) {
            $this->audit('security.login_rate_limited', 'Login blocked by rate limit', $request, null, ['email' => $data['email']]);
            return response()->json(['error' => ['code' => 'RATE_LIMITED', 'message' => 'Too many attempts. Try again in a few minutes.']], 429);
        }
        $user = User::where('email', Str::lower($data['email']))->first();
        if (!$user || !Hash::check($data['password'], $user->password)) {
            RateLimiter::hit($key, 600);
            $this->audit('security.login_failed', 'Failed login attempt', $request, $user, ['email' => $data['email']]);
            return response()->json(['error' => ['code' => 'INVALID_CREDENTIALS', 'message' => 'Email or password is incorrect.']], 401);
        }
        RateLimiter::clear($key);
        $token = $user->createToken('mobile')->plainTextToken;
        $this->audit('auth.login', 'User signed in', $request, $user);
        return response()->json(['user' => $user, 'csrf' => null, 'token' => $token]);
    }

    public function session(Request $request)
    {
        return response()->json(['authenticated' => true, 'user' => $request->user(), 'csrf' => null]);
    }

    public function logout(Request $request)
    {
        $user = $request->user();
        $request->user()->currentAccessToken()?->delete();
        $this->audit('auth.logout', 'User signed out', $request, $user);
        return response()->json(['ok' => true]);
    }

    private function audit(string $type, string $message, Request $request, ?User $user = null, array $metadata = []): void
    {
        AuditEvent::create(['user_id' => $user?->id, 'type' => $type, 'message' => $message, 'ip_address' => $request->ip(), 'metadata' => $metadata]);
    }
}
