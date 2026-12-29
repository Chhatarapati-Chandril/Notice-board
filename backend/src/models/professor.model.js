import pool from "../db/db.js";

// find prof by email
export const findProfessorByEmail = async (email) => {
  const { rows } = await pool.query(
    `SELECT id, email, password_hash
        FROM professors
        WHERE LOWER(email) = LOWER($1)`,
    [email],
  );
  return rows[0] || null;
};

// find prof by id
export const findProfessorById = async (id) => {
  const { rows } = await pool.query(
    `SELECT id, email, password_hash
        FROM professors
        WHERE id = $1`,
    [id],
  );
  return rows[0] || null;
};

// create a new prof
export const createProfessor = async ({ email, password_hash }) => {
  const result = await pool.query(
    `INSERT INTO professors (email, password_hash)
        VALUES ($1 , $2) RETURNING id`,
    [email, password_hash],
  );
  return result.rows[0].id;
};

// update prof password
export const updateProfessorPassword = async (id, password_hash) => {
  await pool.query(
    `UPDATE professors 
        SET password_hash = $1 WHERE id = $2`,
    [password_hash, id],
  );
};
