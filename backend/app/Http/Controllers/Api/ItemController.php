<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreItemRequest;
use App\Http\Requests\UpdateItemRequest;
use App\Models\AuditEvent;
use App\Models\Item;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ItemController extends Controller
{
    public function index(Request $request)
    {
        $search = trim((string) $request->query('search', ''));
        $category = trim((string) $request->query('category', ''));
        $availability = trim((string) $request->query('availability', 'all'));
        $items = Item::query()
            ->when($search, fn ($query) => $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('category', 'like', "%{$search}%")->orWhere('description', 'like', "%{$search}%")->orWhere('location', 'like', "%{$search}%")))
            ->when($category, fn ($query) => $query->where('category', $category))
            ->when($availability === 'available', fn ($query) => $query->where('available', true))
            ->when($availability === 'reserved', fn ($query) => $query->where('available', false))
            ->latest()->get()->map(fn (Item $item) => $this->present($item));
        return response()->json(['items' => $items, 'categories' => Item::query()->select('category')->distinct()->orderBy('category')->pluck('category')]);
    }

    public function store(StoreItemRequest $request)
    {
        $data = $request->validated();
        if ($request->hasFile('cover')) $data['image_path'] = $request->file('cover')->store('items', 'public');
        unset($data['cover']);
        $item = Item::create([...$data, 'available' => true]);
        $this->audit('item.created', "Inventory item created: {$item->name}", $request, ['item_id' => $item->id]);
        return response()->json(['item' => $this->present($item)], 201);
    }

    public function update(UpdateItemRequest $request, Item $item)
    {
        $data = $request->validated();
        if ($request->hasFile('cover')) {
            if ($item->image_path) Storage::disk('public')->delete($item->image_path);
            $data['image_path'] = $request->file('cover')->store('items', 'public');
        }
        unset($data['cover']);
        $item->update($data);
        $this->audit('item.updated', "Inventory item updated: {$item->name}", $request, ['item_id' => $item->id]);
        return response()->json(['item' => $this->present($item->fresh())]);
    }

    public function destroy(Request $request, Item $item)
    {
        if ($item->loans()->whereIn('status', ['pending', 'approved', 'borrowed'])->exists()) return response()->json(['error' => ['code' => 'ITEM_IN_USE', 'message' => 'This item has an active request and cannot be deleted.']], 409);
        if ($item->image_path) Storage::disk('public')->delete($item->image_path);
        $item->delete();
        $this->audit('item.deleted', "Inventory item deleted: {$item->name}", $request, ['item_id' => $item->id]);
        return response()->json(['ok' => true]);
    }

    private function present(Item $item): array
    {
        return [...$item->toArray(), 'image_url' => $item->image_path ? Storage::disk('public')->url($item->image_path) : null];
    }

    private function audit(string $type, string $message, Request $request, array $metadata = []): void
    {
        AuditEvent::create(['user_id' => $request->user()->id, 'type' => $type, 'message' => $message, 'ip_address' => $request->ip(), 'metadata' => $metadata]);
    }
}
