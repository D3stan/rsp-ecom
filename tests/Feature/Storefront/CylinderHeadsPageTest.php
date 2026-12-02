<?php

namespace Tests\Feature\Storefront;

use Tests\TestCase;

class CylinderHeadsPageTest extends TestCase
{
    public function test_page_renders_the_requested_variant(): void
    {
        $this->get(route('cylinder-heads', ['v' => 2]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('cylinder-heads')->where('variant', 2));
    }

    public function test_unknown_variant_falls_back_to_the_first(): void
    {
        $this->get(route('cylinder-heads', ['v' => 'x']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page->component('cylinder-heads')->where('variant', 1));
    }
}
