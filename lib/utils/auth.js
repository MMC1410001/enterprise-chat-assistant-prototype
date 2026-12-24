import { PrismaAdapter } from '@next-auth/prisma-adapter'
import { getServerSession } from 'next-auth/next'
import GoogleProvider from 'next-auth/providers/google'
import prisma from '../singletons/prisma'

/**
 * @type {import('next-auth').AuthOptions}
 */
export const authOptions = {
  adapter: PrismaAdapter(prisma),
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_ID,
      clientSecret: process.env.GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: true,
    })
  ],
  session: {
    strategy: 'jwt'
  },
  pages: {
    signIn: '/sign-in'
  },
  callbacks: {
      async signIn({ user }) {
        if (user.email && (user.email.endsWith('@acmefinance.org.in') || user.email.endsWith('@acmefinance.co.in') || user.email.endsWith('@acmetech.com')) ) {
          return true;
        } else {
          return false;
        }
      },
    async session({ token, session }) {
      if (token) {
        session.user.id = token.id
        session.user.name = token.name
        session.user.email = token.email
        session.user.image = token.picture
      }

      return session
    },
    async jwt({ token, user }) {
      const dbUser = await prisma.user.findFirst({
        where: {
          email: token.email
        }
      })

      if (!dbUser) {
        if (user) {
          token.id = user?.id
        }
        return token
      }

      return {
        id: dbUser.id,
        name: dbUser.name,
        email: dbUser.email,
        picture: dbUser.image
      }
    },
    async redirect({url, baseUrl}) {
      return '/search'
      // return url.startsWith(baseUrl) ? url : baseUrl + '/search';
    }
  }
}

export const getAuthSession = async () => await getServerSession(authOptions);