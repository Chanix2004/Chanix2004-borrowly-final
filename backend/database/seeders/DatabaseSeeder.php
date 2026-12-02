<?php

namespace Database\Seeders;

use App\Models\Item;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        User::updateOrCreate(['email' => 'admin@borrowly.local'], ['name' => 'Maya Santos', 'password' => Hash::make('Admin123!'), 'role' => 'admin']);
        User::updateOrCreate(['email' => 'student@borrowly.local'], ['name' => 'Alex Rivera', 'password' => Hash::make('Student123!'), 'role' => 'user']);
        $items = [
            ['name' => 'Sony A6400 Camera', 'category' => 'Media', 'description' => 'Mirrorless camera kit with 16–50mm lens, two batteries, and a compact tripod.', 'condition' => 'Excellent', 'location' => 'Media Lab · Shelf A'],
            ['name' => 'Epson Classroom Projector', 'category' => 'Presentation', 'description' => 'Bright 3LCD projector for classrooms, exhibit pitches, and student org events.', 'condition' => 'Good', 'location' => 'AV Cage · Bay 02'],
            ['name' => 'Zoom H5 Audio Recorder', 'category' => 'Audio', 'description' => 'Portable four-track recorder with X/Y capsule and two XLR inputs.', 'condition' => 'Good', 'location' => 'Media Lab · Drawer 07'],
            ['name' => 'Hakko Soldering Station', 'category' => 'Workshop', 'description' => 'Temperature-controlled soldering station with stand, sponge, and brass wool.', 'condition' => 'Fair', 'location' => 'Fab Lab · Bench 04'],
            ['name' => 'ThinkPad Field Laptop', 'category' => 'Computing', 'description' => 'Windows field laptop with HDMI output, charger, and protective sleeve.', 'condition' => 'Good', 'location' => 'IT Help Desk · Locker 12'],
            ['name' => 'LED Panel Light Pair', 'category' => 'Media', 'description' => 'Two dimmable LED panels with stands for interviews, shoots, and product demos.', 'condition' => 'Excellent', 'location' => 'Media Lab · Shelf C'],
        ];
        foreach ($items as $item) Item::updateOrCreate(['name' => $item['name']], [...$item, 'available' => true]);
    }
}
