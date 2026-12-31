import pool from "../db/db.js";

export const saveRefreshToken = async ({
  userId,
  userType,
  token,
  expiresAt,
  db = pool,
}) => {
  await db.query(
    `INSERT INTO refresh_tokens (user_id, user_type, token, expires_at)
        VALUES ($1, $2, $3, $4)`,
    [userId, userType, token, expiresAt],
  );
};

export const deleteRefreshToken = async (token) => {
  await pool.query(`DELETE FROM refresh_tokens WHERE token = $1`, [token]);
};

export const deleteAllRefreshTokens = async (userId, userType) => {
  await pool.query(
    `DELETE FROM refresh_tokens WHERE user_id = $1 AND user_type = $2`,
    [userId, userType],
  );
};

export const findRefreshToken = async (token) => {
  const { rows } = await pool.query(
    `SELECT *
     FROM refresh_tokens
     WHERE token = $1
       AND expires_at > NOW()`,
    [token],
  );

  return rows[0] || null;
};
