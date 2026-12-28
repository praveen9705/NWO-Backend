CREATE TRIGGER process_recruitment_review
AFTER INSERT ON registration_reviews
WHEN NEW.review_stage = 'recruitment'
BEGIN

    SELECT RAISE(ABORT, 'Invalid recruitment request')
    WHERE NOT EXISTS (
        SELECT 1
        FROM registration_requests r
        JOIN player_profiles p ON p.id = r.player_id
        JOIN users u ON u.id = p.user_id
        JOIN alliances a ON a.id = r.alliance_id
        WHERE r.id = NEW.request_id
          AND r.registration_type = 'player'
          AND r.status = 'pending_recruitment'
          AND u.role = 'player'
          AND u.is_active = 0
          AND a.is_active = 1
    );

    SELECT RAISE(ABORT, 'Leader approval required')
    WHERE NOT EXISTS (
        SELECT 1
        FROM registration_reviews
        WHERE request_id = NEW.request_id
          AND review_stage = 'leader'
          AND decision = 'approved'
    );

    SELECT RAISE(ABORT, 'Recruiter access required')
    WHERE NOT EXISTS (
        SELECT 1
        FROM users u
        JOIN player_profiles p
            ON p.user_id = u.id
        JOIN alliance_memberships m
            ON m.player_id = p.id
        JOIN alliances a
            ON a.id = m.alliance_id
        JOIN user_badges b
            ON b.user_id = u.id
        WHERE u.id = NEW.reviewer_user_id
          AND u.role = 'leader'
          AND u.is_active = 1
          AND m.rank = 'R5'
          AND m.left_at IS NULL
          AND a.is_active = 1
          AND b.badge_type = 'recruiter'
          AND b.revoked_at IS NULL
    );

    SELECT RAISE(ABORT, 'Own alliance review prohibited')
    WHERE EXISTS (
        SELECT 1
        FROM registration_requests r
        JOIN alliance_memberships m
            ON m.alliance_id = r.alliance_id
        JOIN player_profiles p
            ON p.id = m.player_id
        WHERE r.id = NEW.request_id
          AND p.user_id = NEW.reviewer_user_id
          AND m.left_at IS NULL
    );

    SELECT RAISE(ABORT, 'Independent recruiter required')
    WHERE EXISTS (
        SELECT 1
        FROM registration_reviews
        WHERE request_id = NEW.request_id
          AND review_stage = 'leader'
          AND reviewer_user_id = NEW.reviewer_user_id
    );

    SELECT RAISE(ABORT, 'Rejection reason required')
    WHERE NEW.decision = 'rejected'
      AND length(trim(COALESCE(NEW.remarks, ''))) = 0;

    SELECT RAISE(ABORT, 'Alliance capacity reached')
    WHERE NEW.decision = 'approved'
      AND EXISTS (
        SELECT 1
        FROM registration_requests r
        JOIN alliances a
            ON a.id = r.alliance_id
        WHERE r.id = NEW.request_id
          AND (
            SELECT COUNT(*)
            FROM alliance_memberships m
            WHERE m.alliance_id = a.id
              AND m.left_at IS NULL
          ) >= a.capacity
    );

    SELECT RAISE(ABORT, 'Player already has membership')
    WHERE NEW.decision = 'approved'
      AND EXISTS (
        SELECT 1
        FROM alliance_memberships m
        JOIN registration_requests r
            ON r.player_id = m.player_id
        WHERE r.id = NEW.request_id
          AND m.left_at IS NULL
    );

    INSERT INTO alliance_memberships (
        alliance_id,
        player_id,
        rank
    )
    SELECT
        alliance_id,
        player_id,
        'R1'
    FROM registration_requests
    WHERE id = NEW.request_id
      AND NEW.decision = 'approved';

    UPDATE users
    SET is_active = 1,
        updated_at = CURRENT_TIMESTAMP
    WHERE id = (
        SELECT p.user_id
        FROM player_profiles p
        JOIN registration_requests r
            ON r.player_id = p.id
        WHERE r.id = NEW.request_id
    )
    AND NEW.decision = 'approved';

    UPDATE registration_requests
    SET status = NEW.decision,
        updated_at = CURRENT_TIMESTAMP,
        completed_at = CURRENT_TIMESTAMP
    WHERE id = NEW.request_id;

END;
