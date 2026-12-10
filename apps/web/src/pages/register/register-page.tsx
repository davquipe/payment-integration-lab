import { Link, useLocation, useNavigate } from 'react-router'

import { useForm } from 'react-hook-form'
import { yupResolver } from '@hookform/resolvers/yup'

import { useRegisterMutation } from '../../features/auth/api/auth-api'

import { AuthLayout } from '../../features/auth/components/auth-layout'

import { registerSchema } from '../../features/auth/schemas/auth.schemas'

import type { RegisterFormValues } from '../../features/auth/schemas/auth.schemas'

import { getAuthError } from '../../features/auth/utils/auth.utils'

const fields = [
	{
		name: 'name',
		label: 'Full name',
		type: 'text',
		placeholder: 'Your name',
		autoComplete: 'name',
	},
	{
		name: 'email',
		label: 'Email address',
		type: 'email',
		placeholder: 'you@example.com',
		autoComplete: 'email',
	},
	{
		name: 'password',
		label: 'Password',
		type: 'password',
		placeholder: 'At least 12 characters',
		autoComplete: 'new-password',
	},
	{
		name: 'confirmPassword',
		label: 'Confirm password',
		type: 'password',
		placeholder: 'Repeat your password',
		autoComplete: 'new-password',
	},
] as const

export function RegisterPage() {
	const navigate = useNavigate()
	const location = useLocation()

	const [registerUser, { isLoading }] = useRegisterMutation()

	const {
		register,
		handleSubmit,
		setError,
		clearErrors,
		formState: { errors, isSubmitting },
	} = useForm<RegisterFormValues>({
		resolver: yupResolver(registerSchema),
		defaultValues: {
			name: '',
			email: '',
			password: '',
			confirmPassword: '',
		},
		mode: 'onTouched',
	})

	const busy = isLoading || isSubmitting

	async function onSubmit(values: RegisterFormValues): Promise<void> {
		clearErrors('root')

		try {
			await registerUser({
				name: values.name,
				email: values.email,
				password: values.password,
			}).unwrap()

			await navigate('/login?registered=1', {
				replace: true,
				state: location.state,
			})
		} catch (error: unknown) {
			setError('root', {
				message: getAuthError(error),
			})
		}
	}

	return (
		<AuthLayout
			title="Create your account."
			description="Discover a better shopping experience.">
			<form
				className="auth__form"
				onSubmit={handleSubmit(onSubmit)}
				noValidate>
				{fields.map((field) => {
					const error = errors[field.name]
					const errorId = `${field.name}-error`

					return (
						<div className="auth__field" key={field.name}>
							<label htmlFor={field.name}>{field.label}</label>

							<input
								id={field.name}
								type={field.type}
								placeholder={field.placeholder}
								autoComplete={field.autoComplete}
								aria-invalid={Boolean(error)}
								aria-describedby={error ? errorId : undefined}
								disabled={busy}
								{...register(field.name)}
							/>

							{error && (
								<span id={errorId} className="auth__error">
									{error.message}
								</span>
							)}
						</div>
					)
				})}

				{errors.root?.message && (
					<p className="auth__error auth__error--form" role="alert">
						{errors.root.message}
					</p>
				)}

				<button
					type="submit"
					className="btn btn--primary"
					disabled={busy}>
					{busy ? 'Creating account...' : 'Create account'}
				</button>
			</form>

			<p className="auth__footer">
				Already have an account?{' '}
				<Link to="/login" state={location.state}>
					Sign in
				</Link>
			</p>
		</AuthLayout>
	)
}
