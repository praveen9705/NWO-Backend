CREATE TRIGGER process_leader_review
AFTER INSERT ON registration_reviews
WHEN NEW.review_stage = 'admin'
BEGIN

    SELECT RAISE(ABORT, 'Unauthorized reviewer')
    WHERE NOT EXISTS (
        SELECT 1 FROM users
        WHERE id = NEW.reviewer_user_id
        AND role = 'admin'
        AND is_active = 1
    );

    SELECT RAISE(ABORT, 'Invalid or processed request')
    WHERE NOT EXISTS (
        SELECT 1 FROM registration_requests
        WHERE id = NEW.request_id
        AND registration_type = 'leader'
        AND status = 'pending_admin'
    );

    SELECT RAISE(ABORT, 'Rejection reason required')
    WHERE NEW.decision = 'rejected'
    AND length(trim(COALESCE(NEW.remarks, ''))) = 0;

    SELECT RAISE(ABORT, 'Alliance or account unavailable')
    WHERE NEW.decision = 'approved'
    AND NOT EXISTS (
        SELECT 1
        FROM registration_requests r
        JOIN alliances a ON a.id = r.alliance_id
        JOIN player_profiles p ON p.id = r.player_id
        JOIN users u ON u.id = p.user_id
        WHERE r.id = NEW.request_id
        AND a.is_active = 1
        AND u.role = 'leader'
        AND u.is_active = 0
    );

    INSERT INTO alliance_memberships (
        alliance_id,
        player_id,
        rank
    )
    SELECT alliance_id, player_id, 'R5'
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
