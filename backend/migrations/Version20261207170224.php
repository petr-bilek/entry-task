<?php

declare(strict_types=1);

namespace DoctrineMigrations;

use Doctrine\DBAL\Schema\Schema;
use Doctrine\Migrations\AbstractMigration;

final class Version20261207170224 extends AbstractMigration
{
    public function getDescription(): string
    {
        return 'Create todo and todo_key_counter.';
    }

    public function up(Schema $schema): void
    {
        $this->addSql(<<<'SQL'
            CREATE TABLE todo (
                id UUID NOT NULL,
                key VARCHAR(32) NOT NULL,
                title VARCHAR(255) NOT NULL,
                description TEXT NOT NULL,
                done BOOLEAN NOT NULL,
                created_at TIMESTAMP(0) WITH TIME ZONE NOT NULL,
                user_id UUID NOT NULL,
                PRIMARY KEY (id)
            )
            SQL);
        $this->addSql('CREATE UNIQUE INDEX UNIQ_5A0EB6A0A76ED3958A90ABA9 ON todo (user_id, key)');
        $this->addSql('CREATE INDEX IDX_5A0EB6A0A76ED395 ON todo (user_id)');
        $this->addSql(<<<'SQL'
            CREATE TABLE todo_key_counter (
                last_number INT NOT NULL,
                user_id UUID NOT NULL,
                PRIMARY KEY (user_id)
            )
            SQL);
        $this->addSql(<<<'SQL'
            ALTER TABLE todo
                ADD CONSTRAINT FK_5A0EB6A0A76ED395 FOREIGN KEY (user_id)
                REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE
            SQL);
        $this->addSql(<<<'SQL'
            ALTER TABLE todo_key_counter
                ADD CONSTRAINT FK_CB34F93BA76ED395 FOREIGN KEY (user_id)
                REFERENCES app_user (id) ON DELETE CASCADE NOT DEFERRABLE
            SQL);
    }

    public function down(Schema $schema): void
    {
        $this->addSql('DROP TABLE todo_key_counter');
        $this->addSql('DROP TABLE todo');
    }
}
