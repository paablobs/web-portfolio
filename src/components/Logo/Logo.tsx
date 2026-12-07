type LogoProps = {
    size?: number
}

// "PB" on a 16x16 pixel grid, the same drawing as public/favicon.svg.
// Multiples of 16 keep the pixels sharp.
const Logo = ({ size = 32 }: LogoProps) => (
    <svg
        width={size}
        height={size}
        viewBox='0 0 16 16'
        shapeRendering='crispEdges'
        aria-hidden='true'
        xmlns='http://www.w3.org/2000/svg'
    >
        <path d='M1 0h14v1h1v14h-1v1H1v-1H0V1h1z' fill='#334448' />
        <path d='M2 1h12v1h1v12h-1v1H2v-1H1V2h1z' fill='#063f43' />
        <path d='M2 4h2v8H2zM4 4h2v1H4zM5 5h2v3H5zM4 8h2v1H4zM9 4h2v8H9zM11 4h2v1h-2zM12 5h2v2h-2zM11 7h2v1h-2zM12 8h2v3h-2zM11 11h2v1h-2z' fill='#f2b866' />
    </svg>
)

export default Logo
