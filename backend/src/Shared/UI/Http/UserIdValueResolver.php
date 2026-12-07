<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use App\Shared\Domain\UserId;
use Symfony\Bundle\SecurityBundle\Security;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Controller\ValueResolverInterface;
use Symfony\Component\HttpKernel\ControllerMetadata\ArgumentMetadata;
use Symfony\Component\Security\Core\Exception\AccessDeniedException;

/**
 * Gives a controller the logged-in user's id instead of the User entity.
 */
final readonly class UserIdValueResolver implements ValueResolverInterface
{
    public function __construct(private Security $security)
    {
    }

    /**
     * @return iterable<UserId>
     */
    public function resolve(Request $request, ArgumentMetadata $argument): iterable
    {
        if (UserId::class !== $argument->getType()) {
            return [];
        }

        // The user identifier is the id (User::getUserIdentifier()); the firewall answers 401 without a user.
        $user = $this->security->getUser() ?? throw new AccessDeniedException();

        return [UserId::fromString($user->getUserIdentifier())];
    }
}
