<?php

declare(strict_types=1);

namespace App\Tests;

use PHPUnit\Framework\TestCase;

/**
 * Which way the modules (src/<Module>) and their layers (src/<Module>/<Layer>) may depend on each other, read from
 * the use statements of src/.
 *
 * ponytail: reads only use statements; a class written with its full name in the code (\App\…) is not seen. The code
 * imports every class; switch to deptrac if that ever stops being true.
 */
final class ArchitectureTest extends TestCase
{
    /** The layers a layer may use; UI and Infrastructure do not know each other. */
    private const array LAYERS = [
        'Domain' => ['Domain'],
        'Application' => ['Domain', 'Application'],
        'Infrastructure' => ['Domain', 'Application', 'Infrastructure'],
        'UI' => ['Domain', 'Application', 'UI'],
    ];

    /** Besides itself and Shared, a module may use only these layers of other modules. */
    private const array MODULES = [
        // A todo's owner is the User entity: a one-way relation, User does not know its todos.
        'Todo' => ['User' => ['Domain']],
        'User' => [],
        'Shared' => [],
    ];

    public function testDependenciesFollowTheLayersAndModules(): void
    {
        $violations = [];
        foreach ($this->dependencies() as [$file, $module, $layer, $class]) {
            [, $usedModule, $usedLayer] = explode('\\', $class) + [2 => ''];

            if (!\in_array($usedLayer, self::LAYERS[$layer], true)) {
                $violations[] = "$file: $layer uses $usedLayer ($class)";
            }
            $otherModule = $usedModule !== $module && 'Shared' !== $usedModule;
            if ($otherModule && !\in_array($usedLayer, self::MODULES[$module][$usedModule] ?? [], true)) {
                $violations[] = "$file: module $module uses module $usedModule ($class)";
            }
            // CQRS: the UI writes through commands and reads through queries, never through a repository.
            if ('UI' === $layer && str_ends_with($class, 'Repository')) {
                $violations[] = "$file: UI uses a repository ($class)";
            }
        }

        self::assertSame([], $violations);
    }

    /**
     * @return iterable<array{string, string, string, string}> file, its module and layer, the App class it uses
     */
    private function dependencies(): iterable
    {
        $src = \dirname(__DIR__).'/src/';
        $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($src, \FilesystemIterator::SKIP_DOTS));
        foreach (array_keys(iterator_to_array($files)) as $path) {
            \assert(\is_string($path));
            $file = substr($path, \strlen($src));
            if ('Kernel.php' === $file) {
                continue;
            }
            $parts = explode('/', $file);
            self::assertGreaterThanOrEqual(3, \count($parts), "$file: not inside a layer of a module");
            [$module, $layer] = $parts;
            self::assertArrayHasKey($module, self::MODULES, "$file: unknown module");
            self::assertArrayHasKey($layer, self::LAYERS, "$file: unknown layer");

            foreach (self::usedClasses((string) file_get_contents($path)) as $class) {
                yield [$file, $module, $layer, $class];
            }
        }
    }

    public function testReadsEveryFormOfUseStatement(): void
    {
        $code = <<<'PHP'
            use App\Todo\Domain\Todo;
            use App\Todo\Infrastructure\DoctrineTodoRepository as Repository;
            use App\User\Domain\{User, UserRepository as Users};
            use Symfony\Component\Uid\Uuid;
            PHP;

        self::assertSame([
            'App\Todo\Domain\Todo',
            'App\Todo\Infrastructure\DoctrineTodoRepository',
            'App\User\Domain\User',
            'App\User\Domain\UserRepository',
        ], self::usedClasses($code));
    }

    /**
     * The App classes a file imports: plain, aliased (as) and grouped ({A, B}) use statements.
     *
     * @return list<string>
     */
    private static function usedClasses(string $code): array
    {
        preg_match_all('/^\s*use (App\\\\[\w\\\\]*?)(?:\\\\\{([^}]*)\})?(?:\s+as\s+\w+)?;/m', $code, $uses, \PREG_SET_ORDER);

        $classes = [];
        foreach ($uses as $use) {
            if (!isset($use[2])) {
                $classes[] = $use[1];
                continue;
            }
            foreach (explode(',', $use[2]) as $member) {
                $name = trim((string) preg_replace('/\s+as\s+\w+$/', '', trim($member)));
                if ('' !== $name) {
                    $classes[] = $use[1].'\\'.$name;
                }
            }
        }

        return $classes;
    }
}
