
jest.mock("../models/User");
jest.mock("bcryptjs");
jest.mock("../utils/SanitizeUser");
jest.mock("../utils/GenerateToken", () => ({
    generateToken: jest.fn()
}));
jest.mock("../utils/Emails");
jest.mock("../utils/GenerateOtp");
jest.mock("../models/OTP");
jest.mock("../models/PasswordResetToken");

const User = require("../models/User");
const bcrypt = require("bcryptjs");
const { sanitizeUser } = require("../utils/SanitizeUser");
const { generateToken } = require("../utils/GenerateToken");
const { login } = require("../controllers/Auth");

describe("Backend Login Unit Tests", () => {
    let req;
    let res;

    const existingUser = {
        _id: "user-123",
        name: "Test User",
        email: "test@example.com",
        password: "hashed-password"
    };

    const safeUser = {
        _id: "user-123",
        name: "Test User",
        email: "test@example.com"
    };

    beforeEach(() => {
        jest.clearAllMocks();

        req = {
            body: {
                email: "test@example.com",
                password: "correct-password"
            }
        };

        res = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn().mockReturnThis(),
            cookie: jest.fn().mockReturnThis(),
            clearCookie: jest.fn().mockReturnThis()
        };

        sanitizeUser.mockReturnValue(safeUser);
        generateToken.mockReturnValue("fake-jwt-token");
    });

    test("should login successfully with correct credentials", async () => {
        User.findOne.mockResolvedValue(existingUser);
        bcrypt.compare.mockResolvedValue(true);

        await login(req, res);

        expect(User.findOne).toHaveBeenCalledWith({
            email: "test@example.com"
        });

        expect(bcrypt.compare).toHaveBeenCalledWith(
            "correct-password",
            "hashed-password"
        );

        expect(res.cookie).toHaveBeenCalledWith(
            "token",
            "fake-jwt-token",
            expect.objectContaining({
                httpOnly: true
            })
        );

        expect(res.status).toHaveBeenCalledWith(200);
        expect(res.json).toHaveBeenCalledWith(safeUser);
    });

    test("should reject login when user does not exist", async () => {
        User.findOne.mockResolvedValue(null);

        await login(req, res);

        expect(res.clearCookie).toHaveBeenCalledWith("token");
        expect(res.status).toHaveBeenCalledWith(404);

        expect(res.json).toHaveBeenCalledWith({
            message: "Invalid Credentails"
        });

        expect(bcrypt.compare).not.toHaveBeenCalled();
    });

    test("should reject login when password is incorrect", async () => {
        User.findOne.mockResolvedValue(existingUser);
        bcrypt.compare.mockResolvedValue(false);

        await login(req, res);

        expect(res.clearCookie).toHaveBeenCalledWith("token");
        expect(res.status).toHaveBeenCalledWith(404);

        expect(res.json).toHaveBeenCalledWith({
            message: "Invalid Credentails"
        });
    });

    test("should return server error when database operation fails", async () => {
        User.findOne.mockRejectedValue(new Error("Database error"));

        const consoleSpy = jest
            .spyOn(console, "log")
            .mockImplementation(() => {});

        try {
            await login(req, res);

            expect(res.status).toHaveBeenCalledWith(500);

            expect(res.json).toHaveBeenCalledWith({
                message: "Some error occured while logging in, please try again later"
            });
        } finally {
            consoleSpy.mockRestore();
        }
    });
});
