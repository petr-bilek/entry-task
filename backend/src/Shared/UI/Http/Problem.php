<?php

declare(strict_types=1);

namespace App\Shared\UI\Http;

use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;

/**
 * RFC 9457 problem details response.
 */
final class Problem
{
    /**
     * @param array<mixed> $body    overrides and extra members, e.g. "violations"
     * @param array<mixed> $headers
     */
    public static function response(int $status, ?string $detail = null, array $body = [], array $headers = []): JsonResponse
    {
        $problem = [
            'type' => 'about:blank',
            'title' => Response::$statusTexts[$status] ?? 'Error',
            'status' => $status,
        ];
        if (null !== $detail) {
            $problem['detail'] = $detail;
        }

        return new JsonResponse(
            array_merge($problem, $body),
            $status,
            ['Content-Type' => 'application/problem+json'] + $headers,
        );
    }
}
