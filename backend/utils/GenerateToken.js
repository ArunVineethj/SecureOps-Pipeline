const jwt = require("jsonwebtoken");

exports.generateToken = (payload, isResetToken = false) => {
  const expiresIn = isResetToken
    ? process.env.RESET_TOKEN_EXPIRES_IN || "15m"
    : process.env.JWT_EXPIRES_IN || process.env.TOKEN_EXPIRATION || "7d";

  return jwt.sign(payload, process.env.SECRET_KEY, { expiresIn });
};