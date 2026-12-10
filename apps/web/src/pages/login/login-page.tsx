import { useState } from 'react'

import { Link, useLocation, useSearchParams } from 'react-router'

import { Eye, EyeOff } from 'lucide-react'

import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'

import { useLoginMutation } from '../../features/auth/api/auth-api'

import { AuthLayout } from '../../features/auth/components/auth-layout'

import { loginSchema } from '../../features/auth/schemas/auth.schemas'

import type { LoginFormValues } from '../../features/auth/schemas/auth.schemas'

import { getAuthError } from '../../features/auth/utils/auth.utils'

export function LoginPage() {
	const location = useLocation()

	const [searchParams] = useSearchParams()

	const [showPassword, setShowPassword] = useState(false)

	const [login, { isLoading }] = useLoginMutation()

	const {
		register,
		handleSubmit,
		setError,
		clearErrors,
		formState: { errors, isSubmitting },
	} = useForm<LoginFormValues>({
		resolver: yupResolver(loginSchema),
		defaultValues: {
			email: '',
			password: '',
		},
		mode: 'onTouched',
	})

	const busy = isLoading || isSubmitting

	async function onSubmit(values: LoginFormValues): Promise<void> {
		clearErrors('root')

		try {
			await login(values).unwrap()
		} catch (error: unknown) {
			setError('root', {
				message: getAuthError(error),
			})
		}
	}

	return (
		<AuthLayout
			title="Welcome back."
			description="Sign in to continue to your account.">
			{searchParams.get('registered') === '1' && (
				<p className="auth__notice" role="status">
					Account created successfully. You can now sign in.
				</p>
			)}

			<form
				className="auth__form"
				onSubmit={handleSubmit(onSubmit)}
				noValidate>
				<div className="auth__field">
					<label htmlFor="email">Email address</label>

					<input
						id="email"
						type="email"
						placeholder="you@example.com"
						autoComplete="email"
						aria-invalid={Boolean(errors.email)}
						aria-describedby={
							errors.email ? 'email-error' : undefined
						}
						disabled={busy}
						{...register('email')}
					/>

					{errors.email && (
						<span id="email-error" className="auth__error">
							{errors.email.message}
						</span>
					)}
				</div>

				<div className="auth__field">
					<label htmlFor="password">Password</label>

					<div className="auth__password">
						<input
							id="password"
							type={showPassword ? 'text' : 'password'}
							placeholder="Enter your password"
							autoComplete="current-password"
							aria-invalid={Boolean(errors.password)}
							aria-describedby={
								errors.password ? 'password-error' : undefined
							}
							disabled={busy}
							{...register('password')}
						/>

						<button
							type="button"
							className="auth__toggle"
							aria-label="Show password"
							aria-pressed={showPassword}
							onClick={() => {
								setShowPassword((value) => !value)
							}}>
							{showPassword ? (
								<EyeOff size={18} />
							) : (
								<Eye size={18} />
							)}
						</button>
					</div>

					{errors.password && (
						<span id="password-error" className="auth__error">
							{errors.password.message}
						</span>
					)}
				</div>

				{errors.root?.message && (
					<p className="auth__error auth__error--form" role="alert">
						{errors.root.message}
					</p>
				)}

				<button
					type="submit"
					className="btn btn--primary"
					disabled={busy}>
					{busy ? 'Signing in...' : 'Sign in'}
				</button>
			</form>

			<p className="auth__footer">
				New to Nexus?{' '}
				<Link to="/register" state={location.state}>
					Create an account
				</Link>
			</p>
		</AuthLayout>
	)
}
