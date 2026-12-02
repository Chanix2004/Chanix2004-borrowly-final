<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateItemRequest extends FormRequest
{
    public function authorize(): bool { return $this->user()?->isAdmin() === true; }

    public function rules(): array
    {
        return ['name' => ['sometimes', 'required', 'string', 'min:3', 'max:80'], 'category' => ['sometimes', 'required', 'string', 'max:40'], 'description' => ['sometimes', 'required', 'string', 'min:10', 'max:500'], 'condition' => ['sometimes', 'required', 'string', 'max:30'], 'location' => ['sometimes', 'required', 'string', 'max:100'], 'cover' => ['nullable', 'image', 'mimes:jpeg,png,webp', 'max:5120']];
    }
}
