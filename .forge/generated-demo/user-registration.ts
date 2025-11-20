import express, { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { body, validationResult } from 'express-validator';

interface IUser {
    id: string;
    email: string;
    password: string;
}

interface IRegistrationRequest extends Request {
    body: {
        email: string;
        password: string;
    };
}

class ValidationError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'ValidationError';
    }
}

class UserRegistrationService {
    private static readonly SALT_ROUNDS = 10;
    private static readonly JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
    private static readonly JWT_EXPIRES_IN = '24h';

    public static async validateInput(email: string, password: string): Promise<void> {
        if (!email || !password) {
            throw new ValidationError('Email and password are required');
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new ValidationError('Invalid email format');
        }

        if (password.length < 8) {
            throw new ValidationError('Password must be at least 8 characters long');
        }
    }

    public static async hashPassword(password: string): Promise<string> {
        return bcrypt.hash(password, this.SALT_ROUNDS);
    }

    public static generateToken(userId: string): string {
        return jwt.sign({ userId }, this.JWT_SECRET, {
            expiresIn: this.JWT_EXPIRES_IN
        });
    }
}

class UserRegistrationController {
    public static async register(req: IRegistrationRequest, res: Response, next: NextFunction): Promise<void> {
        try {
            // Validate request body
            await body('email').isEmail().normalizeEmail().run(req);
            await body('password').isLength({ min: 8 }).run(req);

            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                throw new ValidationError(errors.array()[0].msg);
            }

            const { email, password } = req.body;

            // Validate input
            await UserRegistrationService.validateInput(email, password);

            // Here you would typically check if user already exists in your database
            // const existingUser = await UserModel.findOne({ email });
            // if (existingUser) throw new ValidationError('User already exists');

            // Hash password
            const hashedPassword = await UserRegistrationService.hashPassword(password);

            // Create user (mock ID for example)
            const userId = 'mock-user-id';
            // In production, you would save the user to your database here
            // const user = await UserModel.create({ email, password: hashedPassword });

            // Generate JWT token
            const token = UserRegistrationService.generateToken(userId);

            res.status(201).json({
                success: true,
                data: {
                    token,
                    user: {
                        id: userId,
                        email
                    }
                }
            });
        } catch (error) {
            next(error);
        }
    }
}

// Error handling middleware
const errorHandler = (
    err: Error,
    req: Request,
    res: Response,
    next: NextFunction
): void => {
    if (err instanceof ValidationError) {
        res.status(400).json({
            success: false,
            error: err.message
        });
        return;
    }

    console.error('Unexpected error:', err);
    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
};

// Router setup
const router = express.Router();
router.post('/register', UserRegistrationController.register);

// Express app setup
const app = express();
app.use(express.json());
app.use('/api/auth', router);
app.use(errorHandler);

// Environment variables validation
if (!process.env.JWT_SECRET) {
    console.warn('Warning: JWT_SECRET is not set in environment variables');
}

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

export { app, UserRegistrationController, UserRegistrationService };