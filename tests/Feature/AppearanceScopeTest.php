<?php

use App\Models\User;

it('renders the admin area in dark mode when the visitor chose dark', function () {
    $admin = User::factory()->create(['role' => 'admin']);

    $this->withoutVite()->actingAs($admin)->withUnencryptedCookie('appearance', 'dark')->get(route('admin.dashboard'))
        ->assertOk()
        ->assertSee('<html lang="en" class="dark">', false);
});

it('keeps the light-only storefront light when the visitor chose dark', function () {
    $this->withoutVite()->withUnencryptedCookie('appearance', 'dark')->get(route('home'))
        ->assertOk()
        ->assertDontSee('class="dark"', false);
});
