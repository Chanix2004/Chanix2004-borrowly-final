<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreLoanRequest;
use App\Models\AuditEvent;
use App\Models\Item;
use App\Models\Loan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class LoanController extends Controller
{
    public function index(Request $request)
    {
        $query = Loan::with(['item', 'user'])->latest();
        if (!$request->user()->isAdmin()) $query->where('user_id', $request->user()->id);
        return response()->json(['loans' => $query->get()]);
    }

    public function store(StoreLoanRequest $request)
    {
        $data = $request->validated();
        $item = Item::find($data['item_id']);
        if (!$item || !$item->available) return response()->json(['error' => ['code' => 'ITEM_UNAVAILABLE', 'message' => 'That item is currently reserved.']], 409);
        $duplicate = Loan::where('item_id', $item->id)->where('user_id', $request->user()->id)->whereIn('status', ['pending', 'approved', 'borrowed'])->exists();
        if ($duplicate) return response()->json(['error' => ['code' => 'DUPLICATE_REQUEST', 'message' => 'You already have an active request for this item.']], 409);
        $loan = Loan::create([...$data, 'item_id' => $item->id, 'user_id' => $request->user()->id, 'status' => 'pending']);
        $this->audit('loan.requested', "Borrow request created for {$item->name}", $request, ['loan_id' => $loan->id, 'item_id' => $item->id]);
        return response()->json(['loan' => $loan->load('item')], 201);
    }

    public function status(Request $request, Loan $loan)
    {
        Gate::authorize('update', $loan);
        $data = $request->validate(['status' => ['required', 'in:pending,approved,borrowed,returned,rejected']]);
        $desired = $data['status'];
        if (!$request->user()->isAdmin() && $desired !== 'returned') return response()->json(['error' => ['code' => 'FORBIDDEN', 'message' => 'Standard users can only return an approved loan.']], 403);
        if (!$request->user()->isAdmin() && !in_array($loan->status, ['approved', 'borrowed'], true)) return response()->json(['error' => ['code' => 'INVALID_TRANSITION', 'message' => 'Only approved loans can be returned.']], 409);
        if ($request->user()->isAdmin() && $desired === 'approved' && Loan::where('item_id', $loan->item_id)->where('id', '!=', $loan->id)->whereIn('status', ['approved', 'borrowed'])->exists()) return response()->json(['error' => ['code' => 'ITEM_UNAVAILABLE', 'message' => 'Another approved loan already reserves this item.']], 409);
        DB::transaction(function () use ($loan, $desired) {
            $loan->update(['status' => $desired, 'returned_at' => $desired === 'returned' ? now() : null]);
            $loan->item->update(['available' => !Loan::where('item_id', $loan->item_id)->whereIn('status', ['approved', 'borrowed'])->exists()]);
        });
        $this->audit('loan.status_changed', "Loan {$loan->id} changed to {$desired}", $request, ['loan_id' => $loan->id, 'status' => $desired]);
        return response()->json(['loan' => $loan->fresh()->load(['item', 'user'])]);
    }

    private function audit(string $type, string $message, Request $request, array $metadata = []): void
    {
        AuditEvent::create(['user_id' => $request->user()->id, 'type' => $type, 'message' => $message, 'ip_address' => $request->ip(), 'metadata' => $metadata]);
    }
}
