<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditEvent;
use App\Models\Item;
use App\Models\Loan;
use App\Models\User;
use Illuminate\Http\Request;

class AdminController extends Controller
{
    public function summary()
    {
        return response()->json(['summary' => ['items' => Item::count(), 'available' => Item::where('available', true)->count(), 'pending' => Loan::where('status', 'pending')->count(), 'activeLoans' => Loan::whereIn('status', ['approved', 'borrowed'])->count(), 'users' => User::count(), 'auditEvents' => AuditEvent::count()]]);
    }

    public function users()
    {
        return response()->json(['users' => User::query()->latest()->get(['id', 'name', 'email', 'role', 'created_at'])]);
    }

    public function role(Request $request, User $user)
    {
        $data = $request->validate(['role' => ['required', 'in:user,admin']]);
        abort_if($request->user()->is($user) && $data['role'] !== 'admin', 409, 'You cannot remove your own admin role.');
        $user->update(['role' => $data['role']]);
        AuditEvent::create(['user_id' => $request->user()->id, 'type' => 'user.role_changed', 'message' => "Role changed for {$user->email} to {$data['role']}", 'ip_address' => $request->ip(), 'metadata' => ['target_user_id' => $user->id, 'role' => $data['role']]]);
        return response()->json(['user' => $user->fresh()]);
    }

    public function audit()
    {
        return response()->json(['events' => AuditEvent::with('user')->latest()->limit(80)->get()]);
    }
}
