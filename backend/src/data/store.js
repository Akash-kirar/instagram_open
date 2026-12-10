export const user = {
  id: 'akash', name: 'Akash Kirar', handle: 'akashkirar',
  avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=240&q=85',
};

export const posts = [{
  id: 'peak-sunset', author: user, location: 'Bengaluru, India', createdAt: '2h ago',
  caption: 'A peaceful evening in the mountains 🏔️ Nature always gives the best reset. 💙',
  image: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1400&q=90',
  tags: ['Travel', 'Mountains', 'Sunset', 'Nature'], likes: 1842, comments: 243, isLiked: false, isSaved: false,
  commentList: [
    { id: 'c1', name: 'Priya Sharma', text: 'Absolutely stunning! 😍', time: '1h ago' },
    { id: 'c2', name: 'Rohit Verma', text: 'The colors are just magical. Which place is this?', time: '55m ago' },
  ],
}];
