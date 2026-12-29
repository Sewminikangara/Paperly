import type { MigrationInterface, QueryRunner } from 'typeorm';

/** Everything the first release needs. Role and permission rows are reference data, not samples. */
export class InitialSchema1767000000000 implements MigrationInterface {
  name = 'InitialSchema1767000000000';

  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE subjects (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        name varchar(120) NOT NULL,
        slug varchar(120) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        CONSTRAINT uq_subjects_slug UNIQUE (slug),
        CONSTRAINT pk_subjects PRIMARY KEY (id)
      );

      CREATE TABLE categories (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        name varchar(120) NOT NULL,
        slug varchar(120) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        CONSTRAINT uq_categories_slug UNIQUE (slug),
        CONSTRAINT pk_categories PRIMARY KEY (id)
      );

      CREATE TABLE grades (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        name varchar(120) NOT NULL,
        slug varchar(120) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        level smallint NOT NULL,
        CONSTRAINT uq_grades_slug UNIQUE (slug),
        CONSTRAINT pk_grades PRIMARY KEY (id)
      );

      CREATE TABLE educational_boards (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        name varchar(120) NOT NULL,
        slug varchar(120) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        country_code char(2),
        CONSTRAINT uq_educational_boards_slug UNIQUE (slug),
        CONSTRAINT pk_educational_boards PRIMARY KEY (id)
      );

      CREATE TABLE curriculums (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        name varchar(120) NOT NULL,
        slug varchar(120) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        board_id uuid NOT NULL,
        CONSTRAINT uq_curriculums_slug UNIQUE (slug),
        CONSTRAINT pk_curriculums PRIMARY KEY (id)
      );
      CREATE INDEX ix_curriculums_board_id ON curriculums (board_id);

      CREATE TABLE examinations (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        name varchar(120) NOT NULL,
        slug varchar(120) NOT NULL,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        board_id uuid NOT NULL,
        CONSTRAINT uq_examinations_slug UNIQUE (slug),
        CONSTRAINT pk_examinations PRIMARY KEY (id)
      );
      CREATE INDEX ix_examinations_board_id ON examinations (board_id);

      CREATE TABLE examination_years (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        examination_id uuid NOT NULL,
        year smallint NOT NULL,
        session varchar(40) NOT NULL DEFAULT '',
        CONSTRAINT uq_examination_years_examination_id_year_session UNIQUE (examination_id, year, session),
        CONSTRAINT ck_examination_years_year CHECK (year BETWEEN 1900 AND 2100),
        CONSTRAINT pk_examination_years PRIMARY KEY (id)
      );

      CREATE TABLE permissions (
        key varchar(60) NOT NULL,
        description varchar(200) NOT NULL,
        CONSTRAINT pk_permissions PRIMARY KEY (key)
      );

      CREATE TABLE roles (
        key varchar(40) NOT NULL,
        name varchar(80) NOT NULL,
        CONSTRAINT pk_roles PRIMARY KEY (key)
      );

      CREATE TABLE users (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        email varchar(254) NOT NULL,
        password_hash varchar(255) NOT NULL,
        role_key varchar(40) NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'active',
        email_verified_at timestamptz,
        failed_login_count smallint NOT NULL DEFAULT '0',
        locked_until timestamptz,
        last_login_at timestamptz,
        CONSTRAINT uq_users_email UNIQUE (email),
        CONSTRAINT ck_users_email_lowercase CHECK (email = lower(email)),
        CONSTRAINT ck_users_status CHECK (status IN ('active', 'suspended')),
        CONSTRAINT pk_users PRIMARY KEY (id)
      );
      CREATE INDEX ix_users_role_key ON users (role_key);

      CREATE TABLE user_profiles (
        user_id uuid NOT NULL,
        display_name varchar(80) NOT NULL,
        grade_id uuid,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT pk_user_profiles PRIMARY KEY (user_id)
      );

      CREATE TABLE sessions (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL,
        token_hash char(64) NOT NULL,
        last_used_at timestamptz NOT NULL,
        expires_at timestamptz NOT NULL,
        ip varchar(45),
        user_agent varchar(300),
        CONSTRAINT uq_sessions_token_hash UNIQUE (token_hash),
        CONSTRAINT pk_sessions PRIMARY KEY (id)
      );
      CREATE INDEX ix_sessions_user_id ON sessions (user_id);
      CREATE INDEX ix_sessions_expires_at ON sessions (expires_at);

      CREATE TABLE auth_tokens (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL,
        purpose varchar(20) NOT NULL,
        token_hash char(64) NOT NULL,
        expires_at timestamptz NOT NULL,
        CONSTRAINT uq_auth_tokens_token_hash UNIQUE (token_hash),
        CONSTRAINT ck_auth_tokens_purpose CHECK (purpose IN ('verify_email', 'reset_password')),
        CONSTRAINT pk_auth_tokens PRIMARY KEY (id)
      );
      CREATE INDEX ix_auth_tokens_user_id_purpose ON auth_tokens (user_id, purpose);

      CREATE TABLE papers (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        title varchar(200) NOT NULL,
        slug varchar(240) NOT NULL,
        paper_code varchar(40) NOT NULL DEFAULT '',
        description text,
        subject_id uuid NOT NULL,
        grade_id uuid NOT NULL,
        board_id uuid NOT NULL,
        curriculum_id uuid NOT NULL,
        examination_id uuid NOT NULL,
        examination_year_id uuid NOT NULL,
        category_id uuid NOT NULL,
        language varchar(12) NOT NULL,
        status varchar(20) NOT NULL DEFAULT 'draft',
        review_status varchar(20) NOT NULL DEFAULT 'not_submitted',
        visibility varchar(20) NOT NULL DEFAULT 'public',
        uploaded_by_id uuid NOT NULL,
        reviewed_by_id uuid,
        reviewed_at timestamptz,
        review_notes text,
        published_at timestamptz,
        version integer NOT NULL,
        deleted_at timestamptz,
        CONSTRAINT uq_papers_slug UNIQUE (slug),
        CONSTRAINT ck_papers_published_requires_approval CHECK (status <> 'published' OR (review_status = 'approved' AND published_at IS NOT NULL)),
        CONSTRAINT ck_papers_visibility CHECK (visibility IN ('public', 'registered', 'staff')),
        CONSTRAINT ck_papers_review_status CHECK (review_status IN ('not_submitted', 'pending', 'approved', 'changes_requested')),
        CONSTRAINT ck_papers_status CHECK (status IN ('draft', 'published', 'archived')),
        CONSTRAINT pk_papers PRIMARY KEY (id)
      );
      CREATE INDEX ix_papers_subject_id ON papers (subject_id);
      CREATE INDEX ix_papers_grade_id ON papers (grade_id);
      CREATE INDEX ix_papers_board_id ON papers (board_id);
      CREATE INDEX ix_papers_curriculum_id ON papers (curriculum_id);
      CREATE INDEX ix_papers_examination_id ON papers (examination_id);
      CREATE INDEX ix_papers_examination_year_id ON papers (examination_year_id);
      CREATE INDEX ix_papers_category_id ON papers (category_id);
      CREATE INDEX ix_papers_uploaded_by_id ON papers (uploaded_by_id);
      CREATE INDEX ix_papers_status_visibility_published_at ON papers (status, visibility, published_at);

      CREATE TABLE paper_files (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        paper_id uuid NOT NULL,
        kind varchar(20) NOT NULL,
        storage_key varchar(100) NOT NULL,
        original_name varchar(200) NOT NULL,
        size integer NOT NULL,
        sha256 char(64) NOT NULL,
        scan_status varchar(20) NOT NULL,
        uploaded_by_id uuid NOT NULL,
        deleted_at timestamptz,
        purged_at timestamptz,
        CONSTRAINT uq_paper_files_storage_key UNIQUE (storage_key),
        CONSTRAINT ck_paper_files_size CHECK (size > 0),
        CONSTRAINT ck_paper_files_scan_status CHECK (scan_status IN ('clean', 'not_scanned')),
        CONSTRAINT ck_paper_files_kind CHECK (kind IN ('question_paper', 'marking_scheme')),
        CONSTRAINT pk_paper_files PRIMARY KEY (id)
      );
      CREATE INDEX ix_paper_files_paper_id ON paper_files (paper_id);
      CREATE INDEX ix_paper_files_sha256 ON paper_files (sha256);

      CREATE TABLE marking_schemes (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        paper_id uuid NOT NULL,
        file_id uuid NOT NULL,
        released_at timestamptz,
        CONSTRAINT uq_marking_schemes_file_id UNIQUE (file_id),
        CONSTRAINT uq_marking_schemes_paper_id UNIQUE (paper_id),
        CONSTRAINT pk_marking_schemes PRIMARY KEY (id)
      );

      CREATE TABLE bookmarks (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL,
        paper_id uuid NOT NULL,
        CONSTRAINT uq_bookmarks_user_id_paper_id UNIQUE (user_id, paper_id),
        CONSTRAINT pk_bookmarks PRIMARY KEY (id)
      );
      CREATE INDEX ix_bookmarks_paper_id ON bookmarks (paper_id);

      CREATE TABLE paper_views (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL,
        paper_id uuid NOT NULL,
        viewed_at timestamptz NOT NULL,
        CONSTRAINT uq_paper_views_user_id_paper_id UNIQUE (user_id, paper_id),
        CONSTRAINT pk_paper_views PRIMARY KEY (id)
      );
      CREATE INDEX ix_paper_views_user_id_viewed_at ON paper_views (user_id, viewed_at);

      CREATE TABLE downloads (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        user_id uuid NOT NULL,
        paper_id uuid NOT NULL,
        file_id uuid NOT NULL,
        kind varchar(20) NOT NULL,
        CONSTRAINT ck_downloads_kind CHECK (kind IN ('question_paper', 'marking_scheme')),
        CONSTRAINT pk_downloads PRIMARY KEY (id)
      );
      CREATE INDEX ix_downloads_paper_id ON downloads (paper_id);
      CREATE INDEX ix_downloads_created_at ON downloads (created_at);
      CREATE INDEX ix_downloads_user_id_created_at ON downloads (user_id, created_at);

      CREATE TABLE audit_logs (
        id uuid NOT NULL DEFAULT gen_random_uuid(),
        created_at timestamptz NOT NULL DEFAULT now(),
        actor_id uuid,
        action varchar(60) NOT NULL,
        entity_type varchar(40),
        entity_id varchar(60),
        metadata jsonb NOT NULL DEFAULT '{}',
        ip varchar(45),
        request_id varchar(100),
        CONSTRAINT pk_audit_logs PRIMARY KEY (id)
      );
      CREATE INDEX ix_audit_logs_actor_id ON audit_logs (actor_id);
      CREATE INDEX ix_audit_logs_entity_id ON audit_logs (entity_id);
      CREATE INDEX ix_audit_logs_action_created_at ON audit_logs (action, created_at);
      CREATE INDEX ix_audit_logs_created_at ON audit_logs (created_at);

      CREATE TABLE system_settings (
        key varchar(60) NOT NULL,
        value jsonb NOT NULL,
        updated_by_id uuid,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT pk_system_settings PRIMARY KEY (key)
      );

      CREATE TABLE role_permissions (
        role_key varchar(40) NOT NULL,
        permission_key varchar(60) NOT NULL,
        CONSTRAINT pk_role_permissions PRIMARY KEY (role_key, permission_key)
      );
      CREATE INDEX ix_role_permissions_role_key ON role_permissions (role_key);
      CREATE INDEX ix_role_permissions_permission_key ON role_permissions (permission_key);
    `);

    await db.query(`
      ALTER TABLE curriculums
        ADD CONSTRAINT fk_curriculums_board_id FOREIGN KEY (board_id) REFERENCES educational_boards(id) ON DELETE RESTRICT;
      ALTER TABLE examinations
        ADD CONSTRAINT fk_examinations_board_id FOREIGN KEY (board_id) REFERENCES educational_boards(id) ON DELETE RESTRICT;
      ALTER TABLE examination_years
        ADD CONSTRAINT fk_examination_years_examination_id FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE RESTRICT;
      ALTER TABLE users
        ADD CONSTRAINT fk_users_role_key FOREIGN KEY (role_key) REFERENCES roles(key) ON DELETE RESTRICT;
      ALTER TABLE user_profiles
        ADD CONSTRAINT fk_user_profiles_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE user_profiles
        ADD CONSTRAINT fk_user_profiles_grade_id FOREIGN KEY (grade_id) REFERENCES grades(id) ON DELETE SET NULL;
      ALTER TABLE sessions
        ADD CONSTRAINT fk_sessions_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE auth_tokens
        ADD CONSTRAINT fk_auth_tokens_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_subject_id FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_grade_id FOREIGN KEY (grade_id) REFERENCES grades(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_board_id FOREIGN KEY (board_id) REFERENCES educational_boards(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_curriculum_id FOREIGN KEY (curriculum_id) REFERENCES curriculums(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_examination_id FOREIGN KEY (examination_id) REFERENCES examinations(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_examination_year_id FOREIGN KEY (examination_year_id) REFERENCES examination_years(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_category_id FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_uploaded_by_id FOREIGN KEY (uploaded_by_id) REFERENCES users(id) ON DELETE RESTRICT;
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_reviewed_by_id FOREIGN KEY (reviewed_by_id) REFERENCES users(id) ON DELETE RESTRICT;
      ALTER TABLE paper_files
        ADD CONSTRAINT fk_paper_files_paper_id FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE RESTRICT;
      ALTER TABLE paper_files
        ADD CONSTRAINT fk_paper_files_uploaded_by_id FOREIGN KEY (uploaded_by_id) REFERENCES users(id) ON DELETE RESTRICT;
      ALTER TABLE marking_schemes
        ADD CONSTRAINT fk_marking_schemes_paper_id FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE;
      ALTER TABLE marking_schemes
        ADD CONSTRAINT fk_marking_schemes_file_id FOREIGN KEY (file_id) REFERENCES paper_files(id) ON DELETE RESTRICT;
      ALTER TABLE bookmarks
        ADD CONSTRAINT fk_bookmarks_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE bookmarks
        ADD CONSTRAINT fk_bookmarks_paper_id FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE;
      ALTER TABLE paper_views
        ADD CONSTRAINT fk_paper_views_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE paper_views
        ADD CONSTRAINT fk_paper_views_paper_id FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE CASCADE;
      ALTER TABLE downloads
        ADD CONSTRAINT fk_downloads_user_id FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
      ALTER TABLE downloads
        ADD CONSTRAINT fk_downloads_paper_id FOREIGN KEY (paper_id) REFERENCES papers(id) ON DELETE RESTRICT;
      ALTER TABLE downloads
        ADD CONSTRAINT fk_downloads_file_id FOREIGN KEY (file_id) REFERENCES paper_files(id) ON DELETE RESTRICT;
      ALTER TABLE audit_logs
        ADD CONSTRAINT fk_audit_logs_actor_id FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE RESTRICT;
      ALTER TABLE system_settings
        ADD CONSTRAINT fk_system_settings_updated_by_id FOREIGN KEY (updated_by_id) REFERENCES users(id) ON DELETE SET NULL;
      ALTER TABLE role_permissions
        ADD CONSTRAINT fk_role_permissions_role_key FOREIGN KEY (role_key) REFERENCES roles(key) ON DELETE CASCADE ON UPDATE CASCADE;
      ALTER TABLE role_permissions
        ADD CONSTRAINT fk_role_permissions_permission_key FOREIGN KEY (permission_key) REFERENCES permissions(key) ON DELETE CASCADE ON UPDATE CASCADE;
    `);

    // A paper's curriculum, examination and year must all belong to its board and examination.
    await db.query(`
      ALTER TABLE curriculums ADD CONSTRAINT uq_curriculums_id_board_id UNIQUE (id, board_id);
      ALTER TABLE examinations ADD CONSTRAINT uq_examinations_id_board_id UNIQUE (id, board_id);
      ALTER TABLE examination_years
        ADD CONSTRAINT uq_examination_years_id_examination_id UNIQUE (id, examination_id);
      ALTER TABLE papers
        ADD CONSTRAINT fk_papers_curriculum_board
          FOREIGN KEY (curriculum_id, board_id) REFERENCES curriculums (id, board_id),
        ADD CONSTRAINT fk_papers_examination_board
          FOREIGN KEY (examination_id, board_id) REFERENCES examinations (id, board_id),
        ADD CONSTRAINT fk_papers_year_examination
          FOREIGN KEY (examination_year_id, examination_id)
          REFERENCES examination_years (id, examination_id);
    `);

    // Uniqueness among live rows only, so that deleted records do not block replacements.
    await db.query(`
      CREATE UNIQUE INDEX uq_papers_identity ON papers
        (examination_year_id, subject_id, grade_id, curriculum_id, category_id, language, lower(paper_code))
        WHERE deleted_at IS NULL;
      CREATE UNIQUE INDEX uq_paper_files_current ON paper_files (paper_id, kind)
        WHERE deleted_at IS NULL;
    `);

    // Search covers the paper and the names of everything it refers to.
    await db.query(`
      ALTER TABLE papers ADD COLUMN search_vector tsvector;

      CREATE FUNCTION papers_set_search_vector() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        SELECT
          setweight(to_tsvector('simple', concat_ws(' ', NEW.title, NEW.paper_code)), 'A') ||
          setweight(to_tsvector('simple', concat_ws(' ', s.name, g.name, b.name, c.name, e.name,
                                                    y.year, y.session, k.name)), 'B') ||
          setweight(to_tsvector('simple', coalesce(NEW.description, '')), 'C')
        INTO NEW.search_vector
        FROM subjects s, grades g, educational_boards b, curriculums c, examinations e,
             examination_years y, categories k
        WHERE s.id = NEW.subject_id AND g.id = NEW.grade_id AND b.id = NEW.board_id
          AND c.id = NEW.curriculum_id AND e.id = NEW.examination_id
          AND y.id = NEW.examination_year_id AND k.id = NEW.category_id;
        RETURN NEW;
      END $$;
      CREATE TRIGGER papers_search_vector BEFORE INSERT OR UPDATE ON papers
        FOR EACH ROW EXECUTE FUNCTION papers_set_search_vector();

      CREATE FUNCTION papers_refresh_search_vector() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        EXECUTE format('UPDATE papers SET search_vector = NULL WHERE %I = $1', TG_ARGV[0]) USING NEW.id;
        RETURN NULL;
      END $$;
      CREATE TRIGGER subjects_refresh_papers AFTER UPDATE OF name ON subjects
        FOR EACH ROW EXECUTE FUNCTION papers_refresh_search_vector('subject_id');
      CREATE TRIGGER grades_refresh_papers AFTER UPDATE OF name ON grades
        FOR EACH ROW EXECUTE FUNCTION papers_refresh_search_vector('grade_id');
      CREATE TRIGGER boards_refresh_papers AFTER UPDATE OF name ON educational_boards
        FOR EACH ROW EXECUTE FUNCTION papers_refresh_search_vector('board_id');
      CREATE TRIGGER curriculums_refresh_papers AFTER UPDATE OF name ON curriculums
        FOR EACH ROW EXECUTE FUNCTION papers_refresh_search_vector('curriculum_id');
      CREATE TRIGGER examinations_refresh_papers AFTER UPDATE OF name ON examinations
        FOR EACH ROW EXECUTE FUNCTION papers_refresh_search_vector('examination_id');
      CREATE TRIGGER categories_refresh_papers AFTER UPDATE OF name ON categories
        FOR EACH ROW EXECUTE FUNCTION papers_refresh_search_vector('category_id');

      CREATE INDEX ix_papers_search_vector ON papers USING gin (search_vector);
    `);

    await db.query(`
      CREATE FUNCTION audit_logs_reject_change() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        RAISE EXCEPTION 'audit_logs is append-only';
      END $$;
      CREATE TRIGGER audit_logs_append_only BEFORE UPDATE OR DELETE ON audit_logs
        FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_reject_change();
    `);

    await db.query(`
      INSERT INTO roles (key, name) VALUES
        ('student', 'Student'),
        ('content_manager', 'Content manager'),
        ('administrator', 'Administrator'),
        ('super_administrator', 'Super administrator');
      INSERT INTO permissions (key, description) VALUES
        ('papers.manage', 'Create and edit papers, upload files and submit for review'),
        ('papers.review', 'Approve papers or request changes'),
        ('papers.publish', 'Publish and withdraw papers, release marking schemes'),
        ('papers.delete', 'Delete unpublished papers'),
        ('taxonomy.manage', 'Manage subjects, grades, boards, curriculums, examinations and categories'),
        ('files.read', 'List stored files'),
        ('users.read', 'List users'),
        ('users.manage', 'Change roles and suspend accounts'),
        ('users.manage_privileged', 'Manage administrators and grant administrator roles'),
        ('audit.read', 'Read the audit log'),
        ('settings.manage', 'Change system settings');
      INSERT INTO role_permissions (role_key, permission_key)
        SELECT 'super_administrator', key FROM permissions
        UNION ALL
        SELECT 'administrator', key FROM permissions WHERE key <> 'users.manage_privileged'
        UNION ALL
        SELECT 'content_manager', key FROM permissions
        WHERE key IN ('papers.manage', 'taxonomy.manage', 'files.read');
    `);
  }

  /** Destroys all data. The database command refuses to run this in production by default. */
  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      DROP TABLE
        role_permissions,
        system_settings,
        audit_logs,
        downloads,
        paper_views,
        bookmarks,
        marking_schemes,
        paper_files,
        papers,
        auth_tokens,
        sessions,
        user_profiles,
        users,
        roles,
        permissions,
        examination_years,
        examinations,
        curriculums,
        educational_boards,
        grades,
        categories,
        subjects;
      DROP FUNCTION papers_set_search_vector, papers_refresh_search_vector, audit_logs_reject_change;
    `);
  }
}
