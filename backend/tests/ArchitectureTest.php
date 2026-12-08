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
            $parts = explode('/', $file);
            if (\count($parts) < 3) {
                continue; // Kernel.php
            }
            [$module, $layer] = $parts;
            self::assertArrayHasKey($module, self::MODULES, "$file: unknown module");
            self::assertArrayHasKey($layer, self::LAYERS, "$file: unknown layer");

            preg_match_all('/^use (App\\\\[\w\\\\]+);/m', (string) file_get_contents($path), $uses);
            foreach ($uses[1] as $class) {
                yield [$file, $module, $layer, $class];
            }
        }
    }
}
