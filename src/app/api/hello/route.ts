function hello() {
  return Response.json({ message: 'Hello from Next.js!' })
}

export {
  hello as GET,
  hello as HEAD,
  hello as POST,
  hello as PUT,
  hello as PATCH,
  hello as DELETE,
  hello as OPTIONS,
}
