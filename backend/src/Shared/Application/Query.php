<?php

declare(strict_types=1);

namespace App\Shared\Application;

/**
 * A read request; T is what its handler returns, so QueryBus::ask() is typed for PHPStan.
 *
 * @template-covariant T
 */
interface Query
{
}
