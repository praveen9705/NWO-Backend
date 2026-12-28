CREATE TRIGGER process_player_leader_review
AFTER INSERT ON registration_reviews
WHEN NEW.review_stage = 'leader'
BEGIN

    SELECT RAISE(ABORT, 'Invalid or processed player request')
    WHERE NOT EXISTS (
        SELECT 1
        FROM registration_requests r
        JOIN player_profiles p
            ON p.id = r.player_id
        JOIN users u
            ON u.id = p.user_id
        WHERE r.id = NEW.request_id
          AND r.registration_type = 'player'
          AND r.status = 'pending_leader'
          AND u.role = 'player'
          AND u.is_active = 0
    );

    SELECT RAISE(ABORT, 'Unauthorized alliance leader')
    WHERE NOT EXISTS (
        SELECT 1
        FROM registration_requests r
        JOIN alliance_memberships m
            ON m.alliance_id = r.alliance_id
        JOIN player_profiles p
            ON p.id = m.player_id
        JOIN users u
            ON u.id = p.user_id
        JOIN alliances a
            ON a.id = m.alliance_id
        WHERE r.id = NEW.request_id
          AND u.id = NEW.reviewer_user_id
          AND u.role = 'leader'
          AND u.is_active = 1
          AND m.rank = 'R5'
          AND m.left_at IS NULL
          AND a.is_active = 1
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

    SELECT RAISE(ABORT, 'Player already belongs to an alliance')
    WHERE NEW.decision = 'approved'
      AND EXISTS (
        SELECT 1
        FROM alliance_memberships m
        JOIN registration_requests r
            ON r.player_id = m.player_id
        WHERE r.id = NEW.request_id
          AND m.left_at IS NULL
    );

    UPDATE registration_requests
    SET status = 'pending_recruitment',
        updated_at = CURRENT_TIMESTAMP
    WHERE id = NEW.request_id
      AND NEW.decision = 'approved';

    UPDATE registration_requests
    SET status = 'rejected',
        updated_at = CURRENT_TIMESTAMP,
        completed_at = CURRENT_TIMESTAMP
    WHERE id = NEW.request_id
      AND NEW.decision = 'rejected';

END;
