<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreLoanRequest extends FormRequest
{
    public function authorize(): bool { return $this->user() !== null; }

    public function rules(): array
    {
        return ['item_id' => ['required', 'integer', 'exists:items,id'], 'due_date' => ['nullable', 'date', 'after_or_equal:today'], 'notes' => ['nullable', 'string', 'max:500']];
    }
}
