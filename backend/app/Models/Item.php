<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class Item extends Model
{
    use HasFactory;

    protected $fillable = ['name', 'category', 'description', 'condition', 'location', 'image_path', 'available'];

    protected function casts(): array
    {
        return ['available' => 'boolean'];
    }

    public function loans()
    {
        return $this->hasMany(Loan::class);
    }
}
