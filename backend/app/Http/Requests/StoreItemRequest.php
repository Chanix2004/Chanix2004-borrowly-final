<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreItemRequest extends FormRequest
{
    public function authorize(): bool { return $this->user()?->isAdmin() === true; }

    public function rules(): array
    {
        return ['name' => ['required', 'string', 'min:3', 'max:80'], 'category' => ['required', 'string', 'max:40'], 'description' => ['required', 'string', 'min:10', 'max:500'], 'condition' => ['required', 'string', 'max:30'], 'location' => ['required', 'string', 'max:100'], 'cover' => ['nullable', 'image', 'mimes:jpeg,png,webp', 'max:5120']];
    }
}
