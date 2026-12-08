<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261208171447 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Order todos by the number in their key instead of the id.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql('ALTER TABLE todo ADD number INT');
        // The number is the digits at the end of the key, also of keys made under an older prefix.
        $this->addSql("UPDATE todo SET number = CAST(substring(key FROM '[0-9]+$') AS INT)");
        $this->addSql('ALTER TABLE todo ALTER number SET NOT NULL');
        $this->addSql('CREATE UNIQUE INDEX UNIQ_5A0EB6A0A76ED39596901F54 ON todo (user_id, number)');
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP INDEX UNIQ_5A0EB6A0A76ED39596901F54');
        $this->addSql('ALTER TABLE todo DROP number');
    }
}
