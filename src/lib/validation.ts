import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

export const registerSchema = z.object({
  full_name: z.string().min(2, 'Enter your full name.').max(80),
  email: z.string().email('Enter a valid email address.'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters.')
    .regex(/[A-Z]/, 'Include at least one uppercase letter.')
    .regex(/[0-9]/, 'Include at least one number.'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email('Enter a valid email address.'),
});

export const addressSchema = z.object({
  label: z.string().min(2, 'Label required (e.g., Home, Studio)').max(30),
  recipient_name: z.string().min(2, 'Recipient name is required.').max(80),
  phone: z
    .string()
    .regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number.'),
  address_line1: z.string().min(5, 'Street address is required.').max(150),
  address_line2: z.string().max(150).optional(),
  landmark: z.string().max(100).optional(),
  city: z.string().min(2, 'City is required.').max(80),
  state: z.string().min(2, 'State is required.').max(80),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/, 'Enter a valid 6-digit Indian PIN code.'),
});

export const sellerApplicationSchema = z.object({
  applicant_name: z.string().min(2, 'Enter your full name.').max(100),
  store_name: z.string().min(2, 'Enter your studio or store name.').max(100),
  email: z.string().email('Enter a valid email address.'),
  phone: z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number.'),
  craft_specialty: z.string().min(2, 'Specify your craft specialty.').max(100),
  store_description: z.string().min(20, 'Tell buyers about your craft (min 20 characters).').max(1000),
  city: z.string().min(2, 'City is required.').max(80),
  state: z.string().min(2, 'State is required.').max(80),
  address: z.string().min(8, 'Workshop or dispatch address is required.').max(300),
  portfolio_note: z.string().max(400).optional(),
});

export const productFormSchema = z.object({
  name: z.string().min(3, 'Product title must be at least 3 characters.').max(120),
  category_id: z.string().min(1, 'Select a category.'),
  description: z.string().min(15, 'Add a meaningful product description.').max(2000),
  materials: z.string().max(200).optional(),
  origin_city: z.string().max(80).optional(),
  price: z.coerce.number().min(50, 'Minimum price is ₹50.').max(250000),
  stock_quantity: z.coerce.number().int().min(0, 'Stock cannot be negative.').max(10000),
  status: z.enum(['active', 'draft', 'inactive', 'out_of_stock']),
  image_url: z.string().url('Provide a valid image URL or upload an image.').optional().or(z.literal('')),
});

export const reviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  title: z.string().max(80).optional(),
  comment: z.string().min(8, 'Share a short note (min 8 characters).').max(800),
});
