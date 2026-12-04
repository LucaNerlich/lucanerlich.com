import 'react'

declare module 'react' {
    namespace JSX {
        interface IntrinsicElements {
            math: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
                display?: string
                xmlns?: string
            }
            mrow: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            mi: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            mo: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
                fence?: string
                stretchy?: string
            }
            mn: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            mtext: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            mfrac: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            msub: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            msup: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            munderover: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement>
            mspace: React.DetailedHTMLProps<React.HTMLAttributes<HTMLElement>, HTMLElement> & {
                width?: string
            }
        }
    }
}

export {}
